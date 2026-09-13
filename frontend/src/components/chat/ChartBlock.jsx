import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart, Bar,
  LineChart, Line,
  AreaChart, Area,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import CodeBlock from './CodeBlock';

// Fallback quando uma série/fatia não traz "color" no spec.
// Ordem fixa (nunca ciclada por reordenação) — tokens definidos no global.css,
// com passos próprios para o tema escuro.
const FALLBACK_COLORS = [
  'var(--viz-1)',
  'var(--viz-2)',
  'var(--viz-3)',
  'var(--viz-4)',
  'var(--viz-5)',
  'var(--viz-6)',
  'var(--viz-7)',
  'var(--viz-8)',
];

const AXIS = { stroke: 'var(--foreground-muted)', fontSize: 11 };
const TOOLTIP_STYLE = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--foreground)',
  boxShadow: 'var(--shadow-md)',
};
const TOOLTIP_LABEL_STYLE = { color: 'var(--foreground)', fontWeight: 600, marginBottom: 4 };

// Se houver muitas categorias no eixo X, inclina os rótulos para não se sobreporem.
const MANY_TICKS = 6;

const nfFull = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

// Valor completo para o tooltip: "30.067.676,36 R$".
function fmtFull(v, unit) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return v;
  const s = nfFull.format(v);
  return unit ? `${s} ${unit}` : s;
}

// Eixo compacto: 8M, 16M, 1,2k… (em vez de 32000000).
function fmtCompact(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return v;
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  const round = (n) => {
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1).replace('.', ',');
  };
  if (abs >= 1e9) return `${sign}${round(abs / 1e9)}B`;
  if (abs >= 1e6) return `${sign}${round(abs / 1e6)}M`;
  if (abs >= 1e3) return `${sign}${round(abs / 1e3)}k`;
  return `${sign}${round(abs)}`;
}

// Deriva séries a partir das chaves numéricas de data[] quando `series` não é fornecido.
function inferSeries(data, xKey) {
  const row = data.find((d) => d && typeof d === 'object') || {};
  return Object.keys(row)
    .filter((k) => k !== xKey && typeof row[k] === 'number')
    .map((k) => ({ key: k, label: k }));
}

/**
 * Renderiza um gráfico a partir de um bloco ```recharts``` com um spec JSON:
 * { type, title, data[], xKey, series[{key,label,color}], yLabel }
 *
 * Legibilidade garantida para qualquer gráfico: eixo Y compacto (8M/1,2k),
 * todos os rótulos do eixo X (inclinados quando são muitos) e tooltip com o
 * valor completo em pt-BR. Se o JSON estiver incompleto/inválido (ex.: durante
 * o streaming), faz fallback para o bloco de código para não perder conteúdo.
 */
export function ChartBlock({ children }) {
  const raw = String(children).replace(/\n$/, '');

  const spec = useMemo(() => {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }, [raw]);

  if (!spec || !Array.isArray(spec.data) || spec.data.length === 0) {
    return <CodeBlock language="json">{children}</CodeBlock>;
  }

  const type = String(spec.type || 'bar').toLowerCase();
  const xKey = spec.xKey || 'name';
  const unit = spec.yLabel || '';
  const series =
    Array.isArray(spec.series) && spec.series.length
      ? spec.series
      : inferSeries(spec.data, xKey);
  const colorAt = (i, given) => given || FALLBACK_COLORS[i % FALLBACK_COLORS.length];
  const many = spec.data.length > MANY_TICKS;

  const tooltip = (
    <Tooltip
      contentStyle={TOOLTIP_STYLE}
      labelStyle={TOOLTIP_LABEL_STYLE}
      cursor={{ fill: 'color-mix(in oklab, var(--foreground) 6%, transparent)' }}
      formatter={(value, name) => [fmtFull(value, unit), name]}
    />
  );

  const commonAxes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
      <XAxis
        dataKey={xKey}
        {...AXIS}
        interval={0}
        angle={many ? -35 : 0}
        textAnchor={many ? 'end' : 'middle'}
        height={many ? 58 : 26}
        tickMargin={8}
        minTickGap={0}
      />
      <YAxis {...AXIS} width={44} tickFormatter={fmtCompact} />
      {tooltip}
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
    </>
  );

  const chartMargin = { top: 8, right: 16, left: 4, bottom: many ? 8 : 0 };

  let chart;
  if (type === 'line') {
    chart = (
      <LineChart data={spec.data} margin={chartMargin}>
        {commonAxes}
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label || s.key}
            stroke={colorAt(i, s.color)}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    );
  } else if (type === 'area') {
    chart = (
      <AreaChart data={spec.data} margin={chartMargin}>
        {commonAxes}
        {series.map((s, i) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label || s.key}
            stroke={colorAt(i, s.color)}
            fill={colorAt(i, s.color)}
            fillOpacity={0.25}
            strokeWidth={2}
          />
        ))}
      </AreaChart>
    );
  } else if (type === 'pie' || type === 'donut') {
    const s = series[0] || { key: 'value' };
    chart = (
      <PieChart>
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
          formatter={(value, name) => [fmtFull(value, unit), name]}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Pie
          data={spec.data}
          dataKey={s.key}
          nameKey={xKey}
          innerRadius={type === 'donut' ? '55%' : 0}
          outerRadius="80%"
          paddingAngle={1}
        >
          {spec.data.map((entry, i) => (
            <Cell key={i} fill={colorAt(i, entry && entry.color)} />
          ))}
        </Pie>
      </PieChart>
    );
  } else {
    // default: bar
    chart = (
      <BarChart data={spec.data} margin={chartMargin}>
        {commonAxes}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label || s.key} fill={colorAt(i, s.color)} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    );
  }

  return (
    <div className="gc-chart-block">
      {spec.title && <div className="gc-chart-title">{spec.title}</div>}
      <div className="gc-chart-canvas">
        <ResponsiveContainer width="100%" height="100%">
          {chart}
        </ResponsiveContainer>
      </div>
      {unit && <div className="gc-chart-unit">Valores em {unit}</div>}
    </div>
  );
}

export default ChartBlock;
