import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  LogOut,
  Plus,
  MessageSquare,
  RefreshCw,
  AlertCircle,
  X,
  User,
  Settings,
  KeyRound,
  Search,
  Sun,
  Moon,
  Monitor,
  Check,
  ChevronUp,
  BarChart3
} from 'lucide-react';
import { toast } from 'sonner';

import { useAuth } from '@/context/AuthContext';
import { useAgent } from '@/context/AgentContext';
import { useTheme } from '@/context/ThemeContext';
import { apiChatService } from '@/services/apiChat';
import { apiService } from '@/services/api';

import LogoLight from '@/assets/brand/logo-light.png';
import LogoDark from '@/assets/brand/logo-dark.png';

const LeftSidebar = ({
  isOpen,
  onToggle,
  onNewChat,
  onSessionSelect,
  currentSessionId,
  isLoading
}) => {
  const { user, logout } = useAuth();
  const { selectedAgent } = useAgent();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [sessions, setSessions] = useState([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (selectedAgent?.agent?.id) {
      loadSessions();
    }
  }, [selectedAgent]);

  // Close user menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    setTimeout(() => document.addEventListener('click', handler), 0);
    return () => document.removeEventListener('click', handler);
  }, [menuOpen]);

  const loadSessions = async () => {
    try {
      setIsLoadingSessions(true);
      setError('');
      const sessionList = await apiChatService.listSessions();
      setSessions(sessionList);
    } catch (err) {
      setError(`Erro ao carregar conversas: ${err.message}`);
      console.error('Failed to load sessions:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const handleSessionClick = (sessionId) => {
    if (sessionId !== currentSessionId) {
      onSessionSelect(sessionId);
    }
    // Close sidebar on mobile after selection
    if (window.innerWidth < 861) {
      onToggle();
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Data desconhecida';
    try {
      return new Date(dateString).toLocaleDateString('pt-BR');
    } catch { return 'Data inválida'; }
  };

  const formatTime = (dateString) => {
    if (!dateString) return '';
    try {
      return new Date(dateString).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  };

  const getSessionPreview = (session) => {
    const text = session.preview || session.first_message || 'Nova conversa';
    return text.length > 60 ? `${text.substring(0, 60)}...` : text;
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleOpenAdmin = useCallback(async () => {
    const apiBase = import.meta.env.VITE_API_URL || window.location.origin;
    try {
      await apiService.auth.createAdminSession();
      window.location.href = `${apiBase}/admin/`;
    } catch (error) {
      console.error('Erro ao criar sessão admin:', error);
      toast.error('Não foi possível autenticar — abrindo login do painel');
      window.location.href = `${apiBase}/admin/login`;
    }
  }, []);

  const getInitials = (firstName, lastName) => {
    const first = firstName ? firstName.charAt(0).toUpperCase() : '';
    const last = lastName ? lastName.charAt(0).toUpperCase() : '';
    return first + last || 'U';
  };

  // Group sessions by date
  const groupByDate = (list) => {
    const groups = { 'Hoje': [], 'Ontem': [], 'Últimos 7 dias': [], 'Anteriores': [] };
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    list.forEach(s => {
      const d = new Date(s.created_at || s.date);
      d.setHours(0, 0, 0, 0);
      const diff = Math.floor((now - d) / 86400000);
      if (diff === 0) groups['Hoje'].push(s);
      else if (diff === 1) groups['Ontem'].push(s);
      else if (diff <= 7) groups['Últimos 7 dias'].push(s);
      else groups['Anteriores'].push(s);
    });

    return Object.fromEntries(Object.entries(groups).filter(([, v]) => v.length > 0));
  };

  const filtered = sessions.filter(s => {
    if (!filter) return true;
    const text = (s.preview || s.first_message || '').toLowerCase();
    return text.includes(filter.toLowerCase());
  });
  const grouped = groupByDate(filtered);

  const themeOptions = [
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Escuro', icon: Moon },
    { value: 'system', label: 'Sistema', icon: Monitor },
  ];

  return (
    <>
      {/* Mobile scrim */}
      <div className="gc-scrim" data-open={isOpen} onClick={onToggle} />

      {/* Sidebar */}
      <aside className="gc-sidebar gc-glass" data-open={isOpen}>
        {/* Header */}
        <div className="gc-sidebar-header">
          <div className="gc-brand">
            <img src={resolvedTheme === 'dark' ? LogoDark : LogoLight} alt="Atelier Labs" />
            <button className="gc-icon-btn gc-mobile-toggle" onClick={onToggle}>
              <X size={16} />
            </button>
          </div>

          <button className="gc-new-btn" onClick={onNewChat} disabled={isLoading}>
            <Plus size={16} /> Nova conversa
          </button>
        </div>

        {/* Search */}
        <div style={{ padding: '0 14px 10px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 12px', borderRadius: 10,
            background: 'color-mix(in oklab, var(--foreground) 5%, transparent)',
          }}>
            <Search size={14} style={{ color: 'var(--foreground-muted)', flexShrink: 0 }} />
            <input
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Procurar conversas"
              style={{
                flex: 1, border: 0, outline: 0, background: 'transparent',
                font: 'inherit', fontSize: 13, color: 'var(--foreground)',
              }}
            />
          </div>
        </div>

        {/* Sessions */}
        <div className="gc-sessions">
          {error && (
            <div style={{ padding: '8px 14px' }}>
              <div style={{
                padding: '10px 12px', borderRadius: 10,
                background: 'oklch(0.96 0.06 27 / 0.15)',
                border: '1px solid oklch(0.62 0.23 27 / 0.3)',
                display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12,
              }}>
                <AlertCircle size={14} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 1 }} />
                <span style={{ flex: 1, color: 'var(--danger)' }}>{error}</span>
                <button onClick={() => setError('')} style={{ background: 'none', border: 0, color: 'var(--danger)', cursor: 'pointer', padding: 2 }}>
                  <X size={12} />
                </button>
              </div>
            </div>
          )}

          {isLoadingSessions && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--foreground-subtle)' }}>
              <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }} />
              <div>A carregar conversas...</div>
            </div>
          )}

          {!isLoadingSessions && !error && filtered.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--foreground-subtle)' }}>
              <MessageSquare size={24} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
              <div>{filter ? 'Sem resultados' : 'Sem conversas'}</div>
            </div>
          )}

          {!isLoadingSessions && !error && Object.entries(grouped).map(([label, items]) => (
            <div key={label} style={{ marginBottom: 10 }}>
              <div className="gc-sidebar-section">
                <span>{label}</span>
                {label === 'Hoje' && (
                  <button onClick={loadSessions} disabled={isLoadingSessions} title="Atualizar">
                    <RefreshCw size={12} />
                  </button>
                )}
              </div>
              {items.map(s => (
                <button
                  key={s.session_id}
                  className="gc-session-item"
                  data-active={s.session_id === currentSessionId}
                  onClick={() => handleSessionClick(s.session_id)}
                >
                  <div className="gc-session-title">{getSessionPreview(s)}</div>
                  <div className="gc-session-meta">
                    {formatDate(s.created_at || s.date)} · {formatTime(s.created_at || s.date)}
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* User footer */}
        <div className="gc-sidebar-footer" ref={menuRef}>
          <button className="gc-user" onClick={() => setMenuOpen(o => !o)}>
            <div className="gc-avatar">
              {getInitials(user?.first_name, user?.last_name)}
            </div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div className="gc-user-name">{user?.first_name} {user?.last_name}</div>
              <div className="gc-user-email" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.email}
              </div>
            </div>
            <ChevronUp size={14} style={{
              color: 'var(--foreground-muted)',
              transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 200ms',
            }} />
          </button>

          {menuOpen && (
            <div className="gc-user-menu" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div className="gc-menu-head">
                <div style={{ fontSize: 13, fontWeight: 600 }}>{user?.first_name} {user?.last_name}</div>
                <div style={{ fontSize: 11, color: 'var(--foreground-muted)', fontFamily: 'var(--font-mono)' }}>{user?.email}</div>
              </div>

              <Link to="/profile" onClick={() => setMenuOpen(false)} className="gc-menu-item" style={{ textDecoration: 'none', color: 'inherit' }}>
                <User size={15} /> Perfil
              </Link>
              {user?.is_admin && (
                <Link to="/analytics" onClick={() => setMenuOpen(false)} className="gc-menu-item" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <BarChart3 size={15} /> Análises
                </Link>
              )}
              <Link to="/account" onClick={() => setMenuOpen(false)} className="gc-menu-item" style={{ textDecoration: 'none', color: 'inherit' }}>
                <KeyRound size={15} /> Alterar palavra-passe
              </Link>
              {user?.is_admin && (
                <button className="gc-menu-item" onClick={() => { setMenuOpen(false); handleOpenAdmin(); }}>
                  <Settings size={15} /> Administração
                </button>
              )}

              <div className="gc-menu-separator" />
              <div style={{ padding: '6px 12px', fontSize: 11, color: 'var(--foreground-subtle)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Tema
              </div>
              {themeOptions.map(opt => (
                <button
                  key={opt.value}
                  className="gc-menu-item"
                  onClick={() => { setTheme(opt.value); }}
                >
                  <opt.icon size={15} />
                  <span style={{ flex: 1 }}>{opt.label}</span>
                  {theme === opt.value && <Check size={14} style={{ color: 'var(--primary)' }} />}
                </button>
              ))}

              <div className="gc-menu-separator" />
              <button className="gc-menu-item" onClick={() => { setMenuOpen(false); handleLogout(); }} style={{ color: 'var(--danger)' }}>
                <LogOut size={15} /> Terminar sessão
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default LeftSidebar;
