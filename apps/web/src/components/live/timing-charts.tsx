'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';

type Point = { gate: string; value: number | null };

const axis = { fontSize: 12, fill: 'var(--muted-foreground)' };

/**
 * A horse's heart rate at each vet gate against the limit, and its speed on each loop. Each
 * chart is one image with its values in its label; the panel's table carries the same numbers.
 */
export function TimingCharts({
  heartRates,
  speeds,
  limit,
  rtl,
  labels,
}: {
  heartRates: Point[];
  speeds: Point[];
  limit: number;
  rtl: boolean;
  labels: { heartRate: string; speed: string; limit: string };
}) {
  const tone = (bpm: number) =>
    bpm <= limit - 8
      ? 'var(--recovery)'
      : bpm <= limit - 4
        ? 'var(--foreground)'
        : 'var(--live-text)';
  const values = heartRates.flatMap((p) => p.value ?? []);
  const low = Math.min(40, ...values.map((v) => v - 5));
  return (
    <div className="grid gap-4">
      <div role="img" aria-label={labels.heartRate} className="grid gap-1">
        <p
          aria-hidden="true"
          className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase"
        >
          {labels.heartRate.split(':')[0]} · <span className="text-live-text">{labels.limit}</span>
        </p>
        <div aria-hidden="true" className="h-40" dir="ltr">
          <ResponsiveContainer>
            <BarChart
              accessibilityLayer={false}
              data={heartRates}
              margin={{ top: 14, right: 8, bottom: 0, left: -24 }}
            >
              <CartesianGrid vertical={false} stroke="var(--rule-soft)" />
              <XAxis dataKey="gate" reversed={rtl} tick={axis} tickLine={false} axisLine={false} />
              <YAxis
                orientation={rtl ? 'right' : 'left'}
                domain={[low, Math.max(limit + 6, ...values)]}
                tick={axis}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <ReferenceLine y={limit} stroke="var(--live-text)" strokeDasharray="5 4" />
              <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                {heartRates.map((p) => (
                  <Cell key={p.gate} fill={p.value === null ? 'transparent' : tone(p.value)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div role="img" aria-label={labels.speed} className="grid gap-1">
        <p
          aria-hidden="true"
          className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase"
        >
          {labels.speed.split(':')[0]}
        </p>
        <div aria-hidden="true" className="h-36" dir="ltr">
          <ResponsiveContainer>
            <LineChart
              accessibilityLayer={false}
              data={speeds}
              margin={{ top: 10, right: 8, bottom: 0, left: -24 }}
            >
              <CartesianGrid vertical={false} stroke="var(--rule-soft)" />
              <XAxis dataKey="gate" reversed={rtl} tick={axis} tickLine={false} axisLine={false} />
              <YAxis
                orientation={rtl ? 'right' : 'left'}
                domain={['dataMin - 2', 'dataMax + 2']}
                tick={axis}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => v.toFixed(0)}
              />
              <Line
                dataKey="value"
                stroke="var(--indigo)"
                strokeWidth={2.5}
                dot={{ r: 4, fill: 'var(--indigo)' }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
