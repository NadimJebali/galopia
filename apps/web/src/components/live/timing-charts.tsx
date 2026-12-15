import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Point = { gate: string; value: number | null };

/**
 * A horse's heart rate at each vet gate against the limit, and its speed on each loop. Each
 * chart is one image with its values in its label; the panel's table carries the same numbers.
 *
 * Drawn with plain elements rather than a chart library, which cost the live tab 109 kB of
 * JavaScript (see docs/decisions.md, performance budgets). Places are in percentages of the
 * plot, so the server draws the charts at any width.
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
  const rates = heartRates.flatMap((p) => p.value ?? []);
  const rateScale = scale(Math.min(40, ...rates.map((v) => v - 5)), Math.max(limit + 6, ...rates));
  const known = speeds.flatMap((p) => p.value ?? []);
  // With no speed yet, an empty plot at a typical endurance pace.
  const speedScale = known.length
    ? scale(Math.min(...known) - 2, Math.max(...known) + 2)
    : scale(10, 20);
  // Gates read in the page's direction: right to left in Arabic.
  const order = <T,>(points: T[]) => (rtl ? [...points].reverse() : points);
  const gates = order(heartRates);
  const loops = order(speeds);
  // Loop speeds run edge to edge, from the first loop to the last.
  const at = (i: number) => (loops.length === 1 ? 50 : (i / (loops.length - 1)) * 100);
  const dots = loops.flatMap((p, i) =>
    p.value === null ? [] : [{ x: at(i), y: speedScale.y(p.value) }],
  );

  return (
    <div className="grid gap-4">
      <div role="img" aria-label={labels.heartRate} className="grid gap-1">
        <p
          aria-hidden="true"
          className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase"
        >
          {labels.heartRate.split(':')[0]} · <span className="text-live-text">{labels.limit}</span>
        </p>
        <Plot
          scale={rateScale}
          rtl={rtl}
          height={128}
          xLabels={gates.map((p, i) => ({ label: p.gate, x: ((i + 0.5) / gates.length) * 100 }))}
        >
          <svg
            className="absolute inset-x-0 h-px w-full overflow-visible"
            style={{ top: `${rateScale.y(limit)}%` }}
          >
            <line x2="100%" stroke="var(--live-text)" strokeDasharray="5 4" />
          </svg>
          {gates.map((p, i) =>
            p.value === null ? null : (
              <div
                key={p.gate}
                className="absolute bottom-0 -translate-x-1/2 rounded-t-[3px]"
                style={{
                  left: `${((i + 0.5) / gates.length) * 100}%`,
                  width: `min(28px, ${80 / gates.length}%)`,
                  top: `${rateScale.y(p.value)}%`,
                  background: tone(p.value),
                }}
              />
            ),
          )}
        </Plot>
      </div>
      <div role="img" aria-label={labels.speed} className="grid gap-1">
        <p
          aria-hidden="true"
          className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase"
        >
          {labels.speed.split(':')[0]}
        </p>
        <Plot
          scale={speedScale}
          rtl={rtl}
          height={112}
          xLabels={loops.map((p, i) => ({ label: p.gate, x: at(i) }))}
        >
          {/* Stretched to the plot; the stroke keeps its width however it is stretched. */}
          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polyline
              points={dots.map((d) => `${d.x},${d.y}`).join(' ')}
              fill="none"
              stroke="var(--indigo)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {dots.map((d) => (
            <span
              key={d.x}
              className="absolute size-2 -translate-1/2 rounded-full bg-indigo"
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
            />
          ))}
        </Plot>
      </div>
    </div>
  );
}

type Scale = { ticks: number[]; y: (value: number) => number };

/** Where values sit, in % from the top, and the round values to mark on the axis. */
function scale(low: number, high: number): Scale {
  // A round step (1, 2, 2.5 or 5 times a power of ten) giving about five marks.
  const rough = (high - low) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const ticks: number[] = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) ticks.push(+v.toFixed(6));
  return { ticks, y: (value) => ((high - value) / (high - low)) * 100 };
}

/** A plot with its value axis on the reading side, gridlines, and gate names beneath. */
function Plot({
  scale: { ticks, y },
  rtl,
  height,
  xLabels,
  children,
}: {
  scale: Scale;
  rtl: boolean;
  height: number;
  xLabels: { label: string; x: number }[];
  children: ReactNode;
}) {
  const place = (top: number): CSSProperties => ({ top: `${top}%` });
  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className={cn(
        'grid gap-x-2 pt-2 text-[12px] text-muted-foreground tabular-nums',
        rtl ? 'grid-cols-[1fr_2rem]' : 'grid-cols-[2rem_1fr]',
      )}
    >
      <div className={cn('relative', rtl && 'order-2')} style={{ height }}>
        {ticks.map((t) => (
          <span
            key={t}
            className={cn('absolute -translate-y-1/2', rtl ? 'start-0' : 'end-0')}
            style={place(y(t))}
          >
            {Number.isInteger(t) ? t : t.toFixed(1)}
          </span>
        ))}
      </div>
      <div className="relative" style={{ height }}>
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 h-px bg-rule-soft" style={place(y(t))} />
        ))}
        {children}
      </div>
      <div className={cn('relative h-6', rtl ? 'order-3' : 'col-start-2')}>
        {xLabels.map(({ label, x }) => (
          <span
            key={label}
            className={cn(
              'absolute top-1.5 whitespace-nowrap',
              x === 0 ? '' : x === 100 ? '-translate-x-full' : '-translate-x-1/2',
            )}
            style={{ left: `${x}%` }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
