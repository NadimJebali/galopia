'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Standing, Standings } from '@/lib/api/client';
import { positionKm } from '@/lib/course-position';
import { stableColour } from '@/lib/stable-colours';
import { cn } from '@/lib/utils';
import { selectInPlace } from './select-in-place';

const HEIGHT = 236;
const BAND_H = 30;
const BAND_Y = HEIGHT - 62;
const EDGE = 4;
const NARROW = 600;
const SAFFRON = '#E2A72E';
const NIGHT = '#0D0E18';

/**
 * The clock the estimates run on: ticks every 15 s. The server's render and the browser's first
 * one use when the standings were read instead, so the horses don't jump as the page comes alive.
 */
let clock = 0;
const subscribeClock = (tick: () => void) => {
  const id = setInterval(() => {
    clock = Date.now();
    tick();
  }, 15_000);
  return () => clearInterval(id);
};
const readClock = () => (clock ||= Date.now());

/**
 * The carpet course track (docs/DESIGN.md): a woven band from the start to the finish, filled up
 * to the leader, with the vet gates as saffron lozenges and a bib tag over every horse still in
 * the ride. Choosing a tag selects its rider. A broadcast lower-third names the leader. It runs
 * right to left in Arabic, and at phone width the tags fan out so none is hidden.
 */
export function CourseTrack({
  standings: s,
  slug,
  selected,
  className,
}: {
  standings: Standings;
  slug: string;
  /** The rider whose panel is open. */
  selected?: string;
  className?: string;
}) {
  const t = useTranslations('eventPage');
  const locale = useLocale() as Locale;
  const rtl = locale === 'ar';
  const now = useSyncExternalStore(subscribeClock, readClock, () => Date.parse(s.serverTime));
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const ids = useId().replace(/[^a-zA-Z0-9]/g, '');

  const total = s.gates.at(-1)?.distanceKm ?? 0;
  const W = width ?? 900;
  const narrow = W < NARROW;
  const x = (km: number) => {
    const share = total ? Math.min(1, km / total) : 0;
    return rtl ? W - EDGE - share * (W - 2 * EDGE) : EDGE + share * (W - 2 * EDGE);
  };

  const onCourse = s.standings
    .filter((r) => r.state !== 'OUT' && (r.state !== 'NOT_STARTED' || s.status === 'LIVE'))
    .map((r) => ({ r, km: positionKm(r, s, now) }))
    .sort((a, b) => b.km - a.km);
  const leader = s.standings.find((r) => r.position === 1);
  const leadKm = leader ? positionKm(leader, s, now) : 0;
  const lx = x(leadKm);
  const startX = x(0);

  // Kilometre ticks: every 10 km up to 120, every 20 beyond; labels every other tick.
  const step = total > 120 ? 20 : 10;
  const ticks = Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);
  const gateKms = new Set(s.gates.map((g) => g.distanceKm));
  const vetGates = s.gates.filter((g) => g.kind !== 'CHECKPOINT');

  const tags = placeTags(
    onCourse.map(({ km }) => x(km)),
    W,
    narrow,
  ).map((spot, i) => ({ r: onCourse[i]!.r, px: x(onCourse[i]!.km), ...spot }));

  return (
    <div ref={box} className={cn('rounded-[10px] border bg-card px-4 pt-5 pb-3', className)}>
      <svg
        role="group"
        aria-label={t('trackLabel', { km: total })}
        width="100%"
        height={HEIGHT}
        className="block overflow-visible"
        style={{ direction: 'ltr' }}
      >
        <defs>
          <pattern id={`${ids}w`} width="32" height="30" patternUnits="userSpaceOnUse">
            <rect width="32" height="30" fill="#C8372D" />
            <path
              d="M0 3 4 0 8 3 12 0 16 3 20 0 24 3 28 0 32 3V0H0Z M0 27 4 30 8 27 12 30 16 27 20 30 24 27 28 30 32 27V30H0Z"
              fill="#F0E6D3"
            />
            <path d="M16 5 27 15 16 25 5 15Z" fill="#F0E6D3" />
            <path d="M16 9 22 15 16 21 10 15Z" fill="#2B3780" />
            <path d="M16 12.5 18.5 15 16 17.5 13.5 15Z" fill={SAFFRON} />
            <path d="M0 15 3 12 3 18Z M32 15 29 12 29 18Z" fill="#2B3780" />
          </pattern>
          <pattern id={`${ids}d`} width="32" height="30" patternUnits="userSpaceOnUse">
            <rect width="32" height="30" className="fill-dim-a" />
            <path d="M16 5 27 15 16 25 5 15Z" className="fill-dim-b" />
            <path d="M16 9 22 15 16 21 10 15Z" className="fill-dim-a" />
            <path
              d="M0 3 4 0 8 3 12 0 16 3 20 0 24 3 28 0 32 3V0H0Z M0 27 4 30 8 27 12 30 16 27 20 30 24 27 28 30 32 27V30H0Z"
              className="fill-dim-b"
            />
          </pattern>
        </defs>

        <g aria-hidden="true">
          <rect
            x={EDGE}
            y={BAND_Y}
            width={W - 2 * EDGE}
            height={BAND_H}
            fill={`url(#${ids}d)`}
            rx="2"
          />
          {leader && (
            <rect
              x={Math.min(startX, lx)}
              y={BAND_Y}
              width={Math.abs(lx - startX)}
              height={BAND_H}
              fill={`url(#${ids}w)`}
              rx="2"
            />
          )}
          {ticks.map((k) => {
            const big = k % (step * 2) === 0;
            return (
              <g key={k}>
                <line
                  x1={x(k)}
                  x2={x(k)}
                  y1={BAND_Y + BAND_H + 3}
                  y2={BAND_Y + BAND_H + (big ? 10 : 6)}
                  className="stroke-tick"
                />
                {big && !narrow && !gateKms.has(k) && k !== 0 && (
                  <text
                    x={x(k)}
                    y={BAND_Y + BAND_H + 24}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[12px]"
                  >
                    {k}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {vetGates.map((g, i) => {
          const gx = x(g.distanceKm);
          const end = g.kind === 'FINISH';
          const name = end ? t('finishShort') : t('vg', { n: i + 1 });
          return (
            <g key={g.id} data-gate-km={g.distanceKm}>
              <g transform={`translate(${gx} ${BAND_Y + BAND_H / 2})`} aria-hidden="true">
                <Lozenge size={20} />
              </g>
              <text
                x={gx}
                y={BAND_Y + BAND_H + 24}
                // Text keeps the language's own direction inside the left-to-right drawing; the
                // finish label's end then sits at the finish on either side.
                direction={rtl ? 'rtl' : 'ltr'}
                textAnchor={end ? 'end' : 'middle'}
                className="fill-foreground font-heading text-[12.5px] font-semibold"
              >
                {narrow
                  ? end
                    ? g.distanceKm
                    : name
                  : t('trackGate', { gate: name, km: g.distanceKm })}
              </text>
            </g>
          );
        })}

        <g aria-hidden="true">
          {tags.map(({ r, px, tx, ty }) => {
            const colour = stableColour(r.entry.clubId);
            return (
              <g key={r.entry.id}>
                <line
                  x1={tx}
                  x2={px}
                  y1={ty + 22}
                  y2={BAND_Y - 2}
                  stroke={colour}
                  strokeWidth="1.5"
                />
                <path d={`M${px} ${BAND_Y - 2} l-4 -6 h8z`} fill={colour} />
              </g>
            );
          })}
        </g>
        {tags.map(({ r, tx, ty }) => (
          <BibTag
            key={r.entry.id}
            standing={r}
            x={tx}
            y={ty}
            slug={slug}
            selected={r.entry.id === selected}
            locale={locale}
          />
        ))}

        {leader && (
          <LeaderPlate leader={leader} x={lx} width={W} narrow={narrow} rtl={rtl} locale={locale} />
        )}
      </svg>
    </div>
  );
}

const TAG_STEP = 34;

/**
 * Where each tag goes, given where its horse is (leader first). Tags never overlap and stay
 * clear of the leader plate: four rows on a wide track, three on a phone. Wide tracks stack a crowd straight up first and
 * then spread it sideways; under 600px tags spread sideways first, as the band is short.
 */
function placeTags(xs: number[], W: number, narrow: boolean) {
  const placed: { x: number; row: number }[] = [];
  const free = (x: number, row: number) =>
    !placed.some((p) => p.row === row && Math.abs(p.x - x) < TAG_STEP - 2);
  const offsets = [0];
  for (let d = TAG_STEP; d < W; d += TAG_STEP) offsets.push(d, -d);
  const rows = Array.from({ length: narrow ? 3 : 4 }, (_, i) => i);
  return xs.map((px) => {
    const spots = narrow
      ? rows.flatMap((row) => offsets.map((d) => ({ row, d })))
      : offsets.flatMap((d) => rows.map((row) => ({ row, d })));
    const spot = spots
      .map(({ row, d }) => ({ row, x: Math.max(EDGE + 15, Math.min(W - EDGE - 15, px + d)) }))
      .find(({ x, row }) => free(x, row)) ?? { row: rows.length + placed.length, x: px };
    placed.push(spot);
    return { tx: spot.x, ty: BAND_Y - 34 - spot.row * 30 };
  });
}

/** A rider's bib on the track, in their stable colour; it selects the rider. */
function BibTag({
  standing: r,
  x,
  y,
  slug,
  selected,
  locale,
}: {
  standing: Standing;
  x: number;
  y: number;
  slug: string;
  selected: boolean;
  locale: Locale;
}) {
  return (
    <Link
      href={{ pathname: `/events/${slug}`, query: { tab: 'live', entry: r.entry.id } }}
      scroll={false}
      onClick={selectInPlace}
      aria-label={`#${r.entry.bib ?? '—'} ${r.entry.horse.name[locale]}`}
      aria-current={selected ? 'true' : undefined}
      // The focus outline is in the text colour, as a chosen tag is already outlined in saffron.
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-foreground [&:focus-visible>rect]:stroke-3"
    >
      <rect
        x={x - 15}
        y={y}
        width="30"
        height="22"
        rx="3"
        fill={stableColour(r.entry.clubId)}
        stroke={selected ? SAFFRON : 'transparent'}
        strokeWidth="2.5"
      />
      <text
        x={x}
        y={y + 16}
        textAnchor="middle"
        className="fill-white font-heading text-[15px] font-bold"
      >
        {r.entry.bib ?? '—'}
      </text>
    </Link>
  );
}

/**
 * The leader's marker riding on the band, and a broadcast lower-third naming them: a saffron
 * LEADER tab and a night plate with a madder underline.
 */
function LeaderPlate({
  leader: l,
  x: lx,
  width: W,
  narrow,
  rtl,
  locale,
}: {
  leader: Standing;
  x: number;
  width: number;
  narrow: boolean;
  rtl: boolean;
  locale: Locale;
}) {
  const t = useTranslations('eventPage');
  const bw = Math.min(narrow ? W - 2 * EDGE : 320, W - 2 * EDGE);
  const bx = Math.max(EDGE, Math.min(W - EDGE - bw, rtl ? lx - 18 - bw : lx + 18));
  const tw = narrow ? 64 : 78;
  const [tabX, plateX] = rtl ? [bx + bw - tw, bx] : [bx, bx + tw];
  const textX = rtl ? plateX + bw - tw - 12 : plateX + 12;
  const direction = rtl ? 'rtl' : 'ltr';
  // Bibs are isolated so Arabic text doesn't reorder them.
  const bib = rtl ? `\u2066#${l.entry.bib ?? '—'}\u2069` : `#${l.entry.bib ?? '—'}`;
  return (
    <>
      <g transform={`translate(${lx} ${BAND_Y + BAND_H / 2})`} aria-hidden="true">
        <Lozenge size={15} night />
      </g>
      <g role="note">
        <rect x={tabX} y="0" width={tw} height="44" fill={SAFFRON} />
        <text
          x={tabX + tw / 2}
          y="28"
          textAnchor="middle"
          fill={NIGHT}
          className={`font-heading font-extrabold ${narrow ? 'text-[14px]' : 'text-[16px]'}`}
        >
          {t('trackLeader')}
        </text>
        <rect x={plateX} y="0" width={bw - tw} height="44" fill={NIGHT} stroke="#2A2E45" />
        <rect x={plateX} y="40" width={bw - tw} height="4" fill="#C8372D" />
        <text
          x={textX}
          y="19"
          direction={direction}
          textAnchor="start"
          fill="#F0E6D3"
          className="font-heading text-[15px] font-bold"
        >
          {`${bib} ${l.entry.horse.name[locale].toLocaleUpperCase(locale)}`}
        </text>
        <text
          x={textX}
          y="34"
          direction={direction}
          textAnchor="start"
          fill="#CFC5B3"
          className="text-[12px]"
        >
          {t('trackLeaderLine', {
            km: l.distanceKm.toFixed(1),
            speed: l.averageSpeedKmh?.toFixed(1) ?? '—',
            hr: l.lastHeartRate ?? '—',
          })}
        </text>
      </g>
    </>
  );
}

/**
 * The vet-gate and leader marker: a carpet lozenge with a solid core, centred on 0,0. A ring in the
 * page's colour keeps it apart from the woven band's own lozenges. The leader's is filled night,
 * like its lower-third, in either theme.
 */
function Lozenge({ size, night = false }: { size: number; night?: boolean }) {
  const half = size / 2;
  const core = size * 0.4;
  return (
    <g transform="rotate(45)">
      <rect
        x={-half}
        y={-half}
        width={size}
        height={size}
        fill="none"
        className="stroke-background"
        strokeWidth="6"
      />
      <rect
        x={-half}
        y={-half}
        width={size}
        height={size}
        fill={night ? NIGHT : undefined}
        className={night ? undefined : 'fill-background'}
        stroke={SAFFRON}
        strokeWidth="2"
      />
      <rect x={-core / 2} y={-core / 2} width={core} height={core} fill={SAFFRON} />
    </g>
  );
}
