import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import CodeBlock from '@/components/chat/CodeBlock';

// Paleta de fallback quando uma série/fatia não traz "color".
const FALLBACK_COLORS = [
  'oklch(0.55 0.05 250)',
  'oklch(0.62 0.23 27)',
  'oklch(0.78 0.16 75)',
  'oklch(0.71 0.18 142)',
  'oklch(0.60 0.18 300)',
  'oklch(0.70 0.15 200)',
];

const AXIS_PROPS = { stroke: 'var(--foreground-muted)', fontSize: 11 };
const TOOLTIP_STYLE = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
};

// Formato esperado no bloco ```chart / ```recharts:
// {
//   "type": "bar" | "line" | "area" | "pie",
//   "title": "…", "yLabel": "…",
//   "data": [{ "name": "…", "issues": 3 }, …],
//   "xKey": "name",
//   "series": [{ "key": "issues", "label": "…", "color": "#EC4899" }]
// }
function ChartBlock({ children }) {
  const raw = String(children);

  let spec;
  try {
    spec = JSON.parse(raw);
  } catch {
    // JSON inválido — não perdemos o conteúdo, mostramos como código.
    return <CodeBlock language="json">{children}</CodeBlock>;
  }

  const { type = 'bar', title, yLabel, xKey, data, series } = spec || {};

  if (!Array.isArray(data) || data.length === 0 || !Array.isArray(series) || series.length === 0) {
    return <CodeBlock language="json">{children}</CodeBlock>;
  }

  const colorAt = (i, given) => given || FALLBACK_COLORS[i % FALLBACK_COLORS.length];
  const yAxisLabel = yLabel
    ? { value: yLabel, angle: -90, position: 'insideLeft', fontSize: 11, fill: 'var(--foreground-muted)' }
    : undefined;

  let chart;
  if (type === 'line') {
    chart = (
      <LineChart data={data} margin={{ top: 6, right: 12, left: -4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey={xKey} {...AXIS_PROPS} />
        <YAxis {...AXIS_PROPS} label={yAxisLabel} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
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
      <AreaChart data={data} margin={{ top: 6, right: 12, left: -4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey={xKey} {...AXIS_PROPS} />
        <YAxis {...AXIS_PROPS} label={yAxisLabel} />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label || s.key}
            stroke={colorAt(i, s.color)}
            fill={colorAt(i, s.color)}
            fillOpacity={0.18}
            strokeWidth={2}
          />
        ))}
      </AreaChart>
    );
  } else if (type === 'pie') {
    const valueKey = series[0].key;
    chart = (
      <PieChart>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Pie
          data={data}
          dataKey={valueKey}
          nameKey={xKey}
          cx="50%"
          cy="50%"
          outerRadius="78%"
          label
        >
          {data.map((entry, i) => (
            <Cell key={i} fill={colorAt(i, entry.color)} />
          ))}
        </Pie>
      </PieChart>
    );
  } else {
    // default: bar
    chart = (
      <BarChart data={data} margin={{ top: 6, right: 12, left: -4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey={xKey} {...AXIS_PROPS} interval={0} angle={-15} textAnchor="end" height={50} />
        <YAxis {...AXIS_PROPS} label={yAxisLabel} />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'color-mix(in oklab, var(--foreground) 6%, transparent)' }} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label || s.key} fill={colorAt(i, s.color)} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    );
  }

  return (
    <div className="gc-chart-block">
      {title && <div className="gc-chart-title">{title}</div>}
      <div className="gc-chart-canvas">
        <ResponsiveContainer width="100%" height={type === 'pie' ? 280 : 260}>
          {chart}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default ChartBlock;
