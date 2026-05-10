import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  Users,
  Activity,
  Sparkles,
  Building2,
  TriangleAlert,
  MessageSquareText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { toast } from 'sonner';

import { useAuth } from '@/context/AuthContext';
import { useAgent } from '@/context/AgentContext';
import { apiService } from '@/services/api';

const WINDOWS = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'all', label: 'Tudo' },
];

const QUEUE_ACTIONS = [
  { value: 'thumbs_down', label: '👎 não úteis' },
  { value: 'thumbs_up', label: '👍 úteis' },
  { value: 'regenerate', label: '🔄 regenerações' },
  { value: 'all', label: 'Tudo' },
];

const TAG_LABELS = {
  incorrect: 'Resposta incorreta',
  outdated: 'Informação desatualizada',
  off_topic: 'Não respondeu à pergunta',
  unclear: 'Resposta confusa',
  inappropriate: 'Conteúdo inadequado',
  other: 'Outro motivo',
};

const formatPercent = (value) => `${(value ?? 0).toFixed(1)}%`;
const formatDelta = (current, previous) => {
  if (!previous) return current > 0 ? '+∞' : '0%';
  const delta = ((current - previous) / previous) * 100;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
};
const truncate = (text, len = 140) => {
  if (!text) return '';
  return text.length > len ? `${text.slice(0, len)}…` : text;
};

const KpiCard = ({ icon: IconComponent, label, value, sub, accent }) => (
  <div
    className="gc-glass"
    style={{
      padding: 18,
      borderRadius: 18,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      minHeight: 120,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--foreground-muted)', fontSize: 12, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
      {IconComponent && <IconComponent size={14} style={{ color: accent || 'var(--primary)' }} />}
      {label}
    </div>
    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--foreground)' }}>{value}</div>
    {sub && (
      <div style={{ fontSize: 12, color: 'var(--foreground-subtle)' }}>{sub}</div>
    )}
  </div>
);

const SectionTitle = ({ children, hint }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
    <h2 style={{ fontSize: 16, fontWeight: 600 }}>{children}</h2>
    {hint && <span style={{ fontSize: 12, color: 'var(--foreground-subtle)' }}>{hint}</span>}
  </div>
);

const Card = ({ children, style }) => (
  <div className="gc-glass" style={{ padding: 20, borderRadius: 18, ...style }}>
    {children}
  </div>
);

const Analytics = () => {
  const { user } = useAuth();
  const { agents } = useAgent();

  const [window, setWindow] = useState('30d');
  const [agentId, setAgentId] = useState('');
  const [company, setCompany] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [queueAction, setQueueAction] = useState('thumbs_down');
  const [queueOnlyWithComment, setQueueOnlyWithComment] = useState(false);
  const [queueOffset, setQueueOffset] = useState(0);
  const [queue, setQueue] = useState({ items: [], total: 0, limit: 10, offset: 0 });
  const [queueLoading, setQueueLoading] = useState(false);
  const QUEUE_PAGE = 10;

  const params = useMemo(() => {
    const p = { window };
    if (agentId) p.agent_id = Number(agentId);
    if (company) p.company = company;
    return p;
  }, [window, agentId, company]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiService.analytics
      .dashboard(params)
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        toast.error(err?.message || 'Falha ao carregar analytics');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params]);

  // Reset paginação ao mudar filtros
  useEffect(() => {
    setQueueOffset(0);
  }, [queueAction, agentId, company, queueOnlyWithComment]);

  useEffect(() => {
    let cancelled = false;
    setQueueLoading(true);
    apiService.analytics
      .feedbackQueue({
        action: queueAction,
        limit: QUEUE_PAGE,
        offset: queueOffset,
        ...(agentId ? { agent_id: Number(agentId) } : {}),
        ...(company ? { company } : {}),
        ...(queueOnlyWithComment ? { has_metadata: true } : {}),
      })
      .then((res) => {
        if (!cancelled) setQueue(res.data);
      })
      .catch(() => { /* já tem toast no dashboard */ })
      .finally(() => {
        if (!cancelled) setQueueLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queueAction, agentId, company, queueOnlyWithComment, queueOffset]);

  if (!user) return null;
  if (!user.is_admin) return <Navigate to="/chat" replace />;

  const kpis = data?.kpis;
  const timeseries = data?.timeseries || [];
  const agentRanking = data?.agents || [];
  const topUsers = data?.top_users || [];
  const topCompanies = data?.top_companies || [];
  const governance = data?.governance;
  const negativeSummary = data?.negative_summary;
  const topTags = negativeSummary?.top_tags || [];
  const maxTagCount = topTags.reduce((m, t) => Math.max(m, t.count), 0) || 1;

  return (
    <div className="gc-shell" style={{ overflow: 'auto' }}>
      <div className="gc-bg">
        <div className="gc-line gc-line-1" />
        <div className="gc-line gc-line-2" />
        <div className="gc-line gc-line-3" />
      </div>

      <div style={{ alignSelf: 'flex-start', position: 'relative', zIndex: 1, width: '100%', maxWidth: 1280, margin: '0 auto', padding: '24px 24px 80px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700 }}>Análises</h1>
            <p style={{ color: 'var(--foreground-muted)', fontSize: 14 }}>Métricas globais de utilização e qualidade.</p>
          </div>
          <Link
            to="/chat"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '8px 14px', borderRadius: 999,
              background: 'color-mix(in oklab, var(--surface) 60%, transparent)',
              border: '1px solid var(--border)',
              fontSize: 13, color: 'var(--foreground-muted)', textDecoration: 'none',
            }}
          >
            <ArrowLeft size={14} /> Voltar ao chat
          </Link>
        </div>

        {/* Filters */}
        <Card style={{ marginBottom: 18, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {WINDOWS.map((w) => (
              <button
                key={w.value}
                onClick={() => setWindow(w.value)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                  padding: '6px 14px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  background: window === w.value ? 'var(--primary)' : 'transparent',
                  color: window === w.value ? 'white' : 'var(--foreground-muted)',
                  border: `1px solid ${window === w.value ? 'var(--primary)' : 'var(--border)'}`,
                  transition: 'all 150ms',
                }}
              >
                {w.label}
              </button>
            ))}
          </div>
          <select
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            style={{
              padding: '6px 10px', borderRadius: 8, fontSize: 13,
              background: 'var(--surface)', color: 'var(--foreground)',
              border: '1px solid var(--border)',
            }}
          >
            <option value="">Todos os agentes</option>
            {(agents || []).map((a) => (
              <option key={a.agent_id} value={a.agent?.id}>{a.agent?.name}</option>
            ))}
          </select>
          <input
            placeholder="Filtrar por empresa"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            style={{
              padding: '6px 10px', borderRadius: 8, fontSize: 13,
              background: 'var(--surface)', color: 'var(--foreground)',
              border: '1px solid var(--border)', minWidth: 200,
            }}
          />
          {loading && <span style={{ fontSize: 12, color: 'var(--foreground-subtle)' }}>a carregar…</span>}
        </Card>

        {/* KPIs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 18 }}>
          <KpiCard
            icon={Activity}
            label="Total de avaliações"
            value={kpis?.total_feedback ?? 0}
            sub={kpis ? `${formatDelta(kpis.total_feedback, kpis.total_feedback_prev)} vs período anterior` : '—'}
          />
          <KpiCard
            icon={ThumbsUp}
            label="Score líquido"
            value={kpis ? formatPercent(kpis.score_liquido) : '—'}
            sub={kpis ? `${kpis.thumbs_up} 👍 / ${kpis.thumbs_down} 👎` : '—'}
            accent="oklch(0.55 0.05 250)"
          />
          <KpiCard
            icon={ThumbsDown}
            label="Polegares baixo"
            value={kpis?.thumbs_down ?? 0}
            sub="Avaliações negativas"
            accent="var(--danger)"
          />
          <KpiCard
            icon={RefreshCw}
            label="Regenerações"
            value={kpis?.regenerate ?? 0}
            sub="Pedidos de re-resposta"
            accent="var(--warning)"
          />
          <KpiCard
            icon={Users}
            label="Utilizadores ativos"
            value={kpis?.active_users ?? 0}
            sub={kpis ? `${formatDelta(kpis.active_users, kpis.active_users_prev)} vs período anterior` : '—'}
          />
        </div>

        {/* Charts */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 16, marginBottom: 18 }}>
          <Card>
            <SectionTitle hint={`${timeseries.length} pontos`}>Avaliações ao longo do tempo</SectionTitle>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={timeseries} margin={{ top: 6, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" stroke="var(--foreground-muted)" fontSize={11} />
                  <YAxis stroke="var(--foreground-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="thumbs_up" stroke="oklch(0.55 0.05 250)" strokeWidth={2} dot={false} name="👍" />
                  <Line type="monotone" dataKey="thumbs_down" stroke="oklch(0.62 0.23 27)" strokeWidth={2} dot={false} name="👎" />
                  <Line type="monotone" dataKey="regenerate" stroke="oklch(0.78 0.16 75)" strokeWidth={2} dot={false} name="🔄" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <SectionTitle hint={`${agentRanking.length} agentes`}>Ranking de agentes</SectionTitle>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={agentRanking} margin={{ top: 6, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="agent_name" stroke="var(--foreground-muted)" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
                  <YAxis stroke="var(--foreground-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="thumbs_up" stackId="a" fill="oklch(0.55 0.05 250)" name="👍" />
                  <Bar dataKey="thumbs_down" stackId="a" fill="oklch(0.62 0.23 27)" name="👎" />
                  <Bar dataKey="regenerate" stackId="a" fill="oklch(0.78 0.16 75)" name="🔄" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Top users + Pharmacies */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16, marginBottom: 18 }}>
          <Card>
            <SectionTitle hint={`top ${topUsers.length}`}>Utilizadores mais ativos</SectionTitle>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflow: 'auto' }}>
              {topUsers.length === 0 && (
                <div style={{ color: 'var(--foreground-subtle)', fontSize: 13, padding: 12 }}>Sem dados no período.</div>
              )}
              {topUsers.map((u) => (
                <div key={u.user_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '8px 10px', borderRadius: 10, background: 'color-mix(in oklab, var(--surface) 50%, transparent)' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {(u.first_name || '') + ' ' + (u.last_name || '')} <span style={{ color: 'var(--foreground-subtle)', fontFamily: 'var(--font-mono)', fontSize: 11 }}>{u.email}</span>
                    </div>
                    {u.company_name && (
                      <div style={{ fontSize: 11, color: 'var(--foreground-subtle)' }}>{u.company_name}</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--foreground-muted)' }}>
                    <span>👍 {u.thumbs_up}</span>
                    <span>👎 {u.thumbs_down}</span>
                    <span>🔄 {u.regenerate}</span>
                    <span style={{ fontWeight: 700, color: 'var(--foreground)', minWidth: 28, textAlign: 'right' }}>{u.total}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <SectionTitle hint={`top ${topCompanies.length}`}>Empresas por engajamento</SectionTitle>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflow: 'auto' }}>
              {topCompanies.length === 0 && (
                <div style={{ color: 'var(--foreground-subtle)', fontSize: 13, padding: 12 }}>Sem dados no período.</div>
              )}
              {topCompanies.map((p) => (
                <div key={p.company_name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '8px 10px', borderRadius: 10, background: 'color-mix(in oklab, var(--surface) 50%, transparent)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                    <Building2 size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.company_name}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--foreground-muted)', display: 'flex', gap: 10 }}>
                    <span>{p.users} utilizadores</span>
                    <span style={{ fontWeight: 700, color: 'var(--foreground)' }}>{p.total} avaliações</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Negative feedback detail */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16, marginBottom: 18 }}>
          <Card>
            <SectionTitle hint={negativeSummary ? `${negativeSummary.with_metadata} detalhados` : '—'}>
              Razões dos 👎
            </SectionTitle>
            {topTags.length === 0 ? (
              <div style={{ color: 'var(--foreground-subtle)', fontSize: 13, padding: 12 }}>
                Sem feedback negativo detalhado no período.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {topTags.map((t) => {
                  const pct = (t.count / maxTagCount) * 100;
                  return (
                    <div key={t.tag} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ color: 'var(--foreground)' }}>
                          {TAG_LABELS[t.tag] || t.tag}
                        </span>
                        <span style={{ color: 'var(--foreground-muted)', fontWeight: 600 }}>
                          {t.count}
                        </span>
                      </div>
                      <div style={{
                        position: 'relative',
                        height: 8, borderRadius: 999,
                        background: 'color-mix(in oklab, var(--surface) 60%, transparent)',
                        border: '1px solid var(--border)',
                        overflow: 'hidden',
                      }}>
                        <div style={{
                          position: 'absolute', inset: 0,
                          width: `${pct}%`,
                          background: 'linear-gradient(90deg, color-mix(in oklab, var(--danger) 65%, transparent), var(--danger))',
                          transition: 'width 240ms',
                        }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle hint={negativeSummary ? `${negativeSummary.with_comment} comentário(s)` : '—'}>
              Resumo do feedback negativo
            </SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'color-mix(in oklab, var(--danger) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--danger) 25%, transparent)' }}>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                  Total negativos
                </div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {kpis?.thumbs_down ?? 0}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'color-mix(in oklab, var(--danger) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--danger) 25%, transparent)' }}>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                  Com tags
                </div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {negativeSummary?.with_metadata ?? 0}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'color-mix(in oklab, var(--primary) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--primary) 25%, transparent)' }}>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquareText size={12} /> Com comentário
                </div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {negativeSummary?.with_comment ?? 0}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'color-mix(in oklab, var(--surface) 60%, transparent)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                  Taxa de detalhe
                </div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {kpis?.thumbs_down
                    ? `${Math.round(((negativeSummary?.with_metadata ?? 0) / kpis.thumbs_down) * 100)}%`
                    : '—'}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Governance */}
        <Card style={{ marginBottom: 18 }}>
          <SectionTitle hint="estado atual do sistema">Governança</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            {governance && [
              { label: 'Utilizadores', value: governance.users_total, sub: `${governance.users_active} ativos` },
              { label: 'Admins', value: governance.users_admin },
              { label: 'Sem agente', value: governance.users_without_agent, warn: governance.users_without_agent > 0 },
              { label: 'Devem trocar pwd', value: governance.users_must_change_password, warn: governance.users_must_change_password > 0 },
              { label: 'Agentes ativos', value: governance.agents_total },
              { label: 'Agentes sem users', value: governance.agents_without_users, warn: governance.agents_without_users > 0 },
              { label: 'Grupos', value: governance.groups_total },
              { label: 'Tokens setup pendentes', value: governance.pending_setup_tokens },
            ].map((g) => (
              <div key={g.label} style={{ padding: 12, borderRadius: 12, background: 'color-mix(in oklab, var(--surface) 50%, transparent)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>{g.label}</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: g.warn ? 'var(--danger)' : 'var(--foreground)' }}>
                  {g.warn && <TriangleAlert size={14} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />}
                  {g.value}
                </div>
                {g.sub && <div style={{ fontSize: 11, color: 'var(--foreground-subtle)' }}>{g.sub}</div>}
              </div>
            ))}
          </div>
        </Card>

        {/* Feedback queue */}
        <Card style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <SectionTitle hint={`${queue.total} no total`}>Fila de revisão</SectionTitle>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {QUEUE_ACTIONS.map((a) => (
                <button
                  key={a.value}
                  onClick={() => setQueueAction(a.value)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    whiteSpace: 'nowrap',
                    padding: '6px 12px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    lineHeight: 1.2,
                    cursor: 'pointer',
                    background: queueAction === a.value ? 'var(--primary)' : 'transparent',
                    color: queueAction === a.value ? 'white' : 'var(--foreground-muted)',
                    border: `1px solid ${queueAction === a.value ? 'var(--primary)' : 'var(--border)'}`,
                  }}
                >
                  {a.label}
                </button>
              ))}
              <span style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px' }} />
              <button
                onClick={() => setQueueOnlyWithComment((v) => !v)}
                title="Mostrar apenas itens com comentário ou tags"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.2,
                  cursor: 'pointer',
                  background: queueOnlyWithComment ? 'color-mix(in oklab, var(--primary) 14%, transparent)' : 'transparent',
                  color: queueOnlyWithComment ? 'var(--primary)' : 'var(--foreground-muted)',
                  border: `1px solid ${queueOnlyWithComment ? 'color-mix(in oklab, var(--primary) 50%, transparent)' : 'var(--border)'}`,
                }}
              >
                <MessageSquareText size={12} />
                Apenas com comentário
              </button>
            </div>
          </div>

          {queueLoading && <div style={{ fontSize: 12, color: 'var(--foreground-subtle)' }}>a carregar…</div>}
          {!queueLoading && queue.items.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--foreground-subtle)', padding: 12 }}>Nada para revisar 🎉</div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {queue.items.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: 12, borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'color-mix(in oklab, var(--surface) 40%, transparent)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                  <div style={{ fontSize: 12, color: 'var(--foreground-muted)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Sparkles size={12} style={{ color: 'var(--primary)' }} />
                    <strong style={{ color: 'var(--foreground)' }}>{item.agent_name}</strong>
                    <span>·</span>
                    <span>{item.user_first_name} {item.user_last_name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{item.user_email}</span>
                    {item.company_name && <><span>·</span><span>{item.company_name}</span></>}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--foreground-subtle)' }}>
                    {new Date(item.created_at).toLocaleString('pt-PT')}
                  </div>
                </div>
                {item.user_prompt && (
                  <div style={{ fontSize: 13, marginBottom: 6 }}>
                    <span style={{ color: 'var(--foreground-subtle)', fontWeight: 600, marginRight: 6 }}>Prompt:</span>
                    {truncate(item.user_prompt, 240)}
                  </div>
                )}
                {item.agent_response && (
                  <div style={{ fontSize: 13, color: 'var(--foreground-muted)' }}>
                    <span style={{ color: 'var(--foreground-subtle)', fontWeight: 600, marginRight: 6 }}>Resposta:</span>
                    {truncate(item.agent_response, 320)}
                  </div>
                )}
                {item.metadata?.tags?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {item.metadata.tags.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: 11, fontWeight: 500,
                          padding: '3px 9px', borderRadius: 999,
                          background: 'color-mix(in oklab, var(--danger) 12%, transparent)',
                          border: '1px solid color-mix(in oklab, var(--danger) 40%, transparent)',
                          color: 'var(--danger)',
                        }}
                      >
                        {TAG_LABELS[t] || t}
                      </span>
                    ))}
                  </div>
                )}
                {item.metadata?.comment && (
                  <div style={{
                    marginTop: 8, padding: '8px 10px', borderRadius: 8,
                    background: 'color-mix(in oklab, var(--danger) 6%, transparent)',
                    border: '1px solid color-mix(in oklab, var(--danger) 25%, transparent)',
                    fontSize: 13, color: 'var(--foreground)',
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4 }}>
                      Comentário do utilizador
                    </div>
                    <div style={{ fontStyle: 'italic' }}>“{item.metadata.comment}”</div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Paginação */}
          {queue.total > QUEUE_PAGE && (() => {
            const start = queue.total === 0 ? 0 : queueOffset + 1;
            const end = Math.min(queueOffset + QUEUE_PAGE, queue.total);
            const totalPages = Math.max(1, Math.ceil(queue.total / QUEUE_PAGE));
            const currentPage = Math.floor(queueOffset / QUEUE_PAGE) + 1;
            const canPrev = queueOffset > 0;
            const canNext = queueOffset + QUEUE_PAGE < queue.total;
            const navBtn = (disabled) => ({
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: disabled ? 'transparent' : 'var(--primary)',
              color: disabled ? 'var(--foreground-subtle)' : 'white',
              border: `1px solid ${disabled ? 'var(--border)' : 'var(--primary)'}`,
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.5 : 1,
              transition: 'all 140ms',
            });
            return (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                flexWrap: 'wrap',
              }}>
                <div style={{ fontSize: 12, color: 'var(--foreground-muted)' }}>
                  {start}–{end} de {queue.total}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    onClick={() => canPrev && setQueueOffset(Math.max(0, queueOffset - QUEUE_PAGE))}
                    disabled={!canPrev || queueLoading}
                    style={navBtn(!canPrev || queueLoading)}
                  >
                    <ChevronLeft size={14} /> Anterior
                  </button>
                  <span style={{ fontSize: 12, color: 'var(--foreground-subtle)', padding: '0 4px' }}>
                    Página {currentPage} de {totalPages}
                  </span>
                  <button
                    onClick={() => canNext && setQueueOffset(queueOffset + QUEUE_PAGE)}
                    disabled={!canNext || queueLoading}
                    style={navBtn(!canNext || queueLoading)}
                  >
                    Próxima <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })()}
        </Card>
      </div>
    </div>
  );
};

export default Analytics;
