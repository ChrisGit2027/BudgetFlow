import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { ChevronRight } from 'lucide-react';
import CategoryTransactionsDialog from '@/components/reports/CategoryTransactionsDialog';

// Muted palette drawn from the app's blues, greens and violets so the chart sits
// with the rest of the Dashboard instead of shouting over it.
const COLORS = [
  '#1e3a8a', '#2563eb', '#0d9488', '#059669', '#7c3aed',
  '#c2410c', '#be123c', '#a16207', '#0e7490', '#64748b',
];

function eur(n) {
  return '€' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Category names sit inside their slice when they fit; a name too long for its
// slice is written outside with a leader line back to it.
const RADIAN = Math.PI / 180;
const LABEL_FONT = 9;
const CHAR_W = 4.6;

function sliceLabel(props) {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
  const name = props.name ?? props.payload?.name ?? '';
  // Slices under 3% are too thin to label; the legend below still lists them.
  if (!name || percent < 0.03) return null;

  const angle = -midAngle * RADIAN;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const labelRadius = innerRadius + (outerRadius - innerRadius) * 0.55;
  const chord = 2 * labelRadius * Math.sin(Math.min(Math.PI, percent * Math.PI) / 2);
  const textWidth = name.length * CHAR_W;

  if (chord >= textWidth + 8) {
    return (
      <text
        x={cx + labelRadius * cos}
        y={cy + labelRadius * sin}
        fill="#ffffff"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={LABEL_FONT}
        fontWeight={600}
      >
        {name}
      </text>
    );
  }

  const edgeX = cx + outerRadius * cos;
  const edgeY = cy + outerRadius * sin;
  const kneeX = cx + (outerRadius + 8) * cos;
  const kneeY = cy + (outerRadius + 8) * sin;
  const dir = cos >= 0 ? 1 : -1;
  const endX = kneeX + dir * 6;
  return (
    <g>
      <polyline
        points={`${edgeX},${edgeY} ${kneeX},${kneeY} ${endX},${kneeY}`}
        fill="none"
        stroke="#94a3b8"
        strokeWidth={1}
      />
      <text
        x={endX + dir * 3}
        y={kneeY}
        textAnchor={dir > 0 ? 'start' : 'end'}
        dominantBaseline="central"
        fontSize={LABEL_FONT}
        fontWeight={600}
        fill="#0f172a"
      >
        {name}
      </text>
    </g>
  );
}

export default function SpendingPieChart({ data }) {
  const total = useMemo(() => data.reduce((s, d) => s + d.value, 0), [data]);
  // Tapping a category in the legend lists the transactions behind it.
  const [selected, setSelected] = useState(null);
  const selectedRow = selected ? data.find((d) => d.name === selected) : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-full sm:w-[340px] h-[250px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="52%"
              outerRadius="74%"
              paddingAngle={2}
              cornerRadius={4}
              isAnimationActive={false}
              label={sliceLabel}
              labelLine={false}
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [eur(value), name]}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid rgba(15, 23, 42, 0.08)',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                fontSize: 12,
                padding: '6px 10px',
              }}
              itemStyle={{ color: '#0f172a' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</span>
          <span className="text-base font-heading font-semibold">{eur(total)}</span>
        </div>
      </div>

      <div className="w-full min-w-0 space-y-1">
        {data.map((d, i) => (
          <button
            key={d.name}
            type="button"
            onClick={() => setSelected(d.name)}
            className="w-full flex items-center gap-2.5 text-sm rounded-md px-1 py-1 text-left select-none active:bg-slate-50"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: COLORS[i % COLORS.length] }}
            />
            <span className="truncate flex-1 text-foreground">{d.name}</span>
            <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
              {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
            <span className="font-medium tabular-nums whitespace-nowrap">{eur(d.value)}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </div>

      <CategoryTransactionsDialog
        open={!!selectedRow}
        onOpenChange={(o) => { if (!o) setSelected(null); }}
        title={selectedRow?.name}
        txs={selectedRow?.txs || []}
        total={selectedRow?.value || 0}
      />
    </div>
  );
}