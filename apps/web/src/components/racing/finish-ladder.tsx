'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';

export type Rung = { id: string; position: number; horse: string; colour: string; behind: number };

const PAD = 28;
const LANE = 30;
const TAG = 12; // half a tag's width
const GAP = 6; // between a tag and its name

/** A name's width, near enough, in the ladder's bold 14px type. */
const nameWidth = (name: string) => name.length * 8.5;

/**
 * The finishing ladder (docs/DESIGN.md): the winning post, and each finisher set back from it by
 * the lengths it was beaten, as a tag in its silks' colour with its place and name. The race runs
 * towards the reading direction's end, so the post is at the right, or the left in Arabic. Tags
 * stack in as few rows as keep every name clear of the others.
 */
export function FinishLadder({
  rungs,
  label,
  post,
}: {
  rungs: Rung[];
  label: string;
  post: string;
}) {
  const rtl = (useLocale() as Locale) === 'ar';
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const W = width ?? 700;
  const span = Math.max(1, ...rungs.map((r) => r.behind));
  const x = (behind: number) => {
    const share = (behind / span) * (W - 2 * PAD - 2 * TAG);
    return rtl ? PAD + TAG + share : W - PAD - TAG - share;
  };

  // Each tag with its name on whichever side has room, in the first row where it overlaps nothing.
  const lanes: [number, number][][] = [];
  const placed = rungs.map((r) => {
    const px = x(r.behind);
    const room = nameWidth(r.horse) + GAP;
    const behindSide = rtl ? px + TAG + room < W : px - TAG - room > 0; // away from the post
    const left = rtl ? !behindSide : behindSide;
    const from = left ? px - TAG - room : px - TAG;
    const to = left ? px + TAG : px + TAG + room;
    let lane = lanes.findIndex((spans) => spans.every(([a, b]) => to + 4 < a || from - 4 > b));
    if (lane === -1) lane = lanes.push([]) - 1;
    lanes[lane]!.push([from, to]);
    return { ...r, px, left, lane };
  });
  const base = 20 + lanes.length * LANE + 8;
  const height = base + 30;

  return (
    <div ref={box} className="w-full">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        width={W}
        height={height}
        role="img"
        aria-label={label}
        direction="ltr"
        className="block max-w-full"
      >
        <line x1={PAD / 2} x2={W - PAD / 2} y1={base} y2={base} className="stroke-border" />
        <line x1={x(0)} x2={x(0)} y1={6} y2={base + 6} className="stroke-live" strokeWidth={2} />
        <text
          x={x(0)}
          y={height - 8}
          textAnchor={rtl ? 'start' : 'end'}
          className="fill-muted-foreground text-[12px] font-semibold"
        >
          {post}
        </text>
        {placed.map((r) => {
          const py = 20 + r.lane * LANE + TAG;
          return (
            <g key={r.id}>
              <line
                x1={r.px}
                x2={r.px}
                y1={py + TAG}
                y2={base}
                className="stroke-tick"
                strokeDasharray="2 3"
              />
              <circle
                cx={r.px}
                cy={base}
                r={3.5}
                className={r.position === 1 ? 'fill-gold' : 'fill-muted-foreground'}
              />
              <g transform={`translate(${r.px - TAG} ${py - TAG})`}>
                <rect
                  width={2 * TAG}
                  height={2 * TAG}
                  rx={4}
                  fill={r.colour}
                  className="stroke-black/30"
                />
                <text
                  x={TAG}
                  y={17}
                  textAnchor="middle"
                  className="fill-white font-heading text-[14px] font-bold"
                  style={{ paintOrder: 'stroke', stroke: '#0008', strokeWidth: 2 }}
                >
                  {r.position}
                </text>
              </g>
              {/* direction="ltr" keeps start/end meaning left/right; Arabic names still shape. */}
              <text
                x={r.left ? r.px - TAG - GAP : r.px + TAG + GAP}
                y={py + 5}
                textAnchor={r.left ? 'end' : 'start'}
                className="fill-foreground font-heading text-[14px] font-bold"
              >
                {r.horse}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
