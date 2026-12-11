'use client';

import { ArrowDown, ArrowUp, Plus, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { ArenaPlan } from '@/components/jumping/arena-plan';
import type { ArenaInput, JumpingClass } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { control, fieldLabel, primaryButton, quietButton } from './styles';

type FenceType = JumpingClass['fences'][number]['type'];
type Draft = {
  key: string;
  id?: string;
  number: string;
  type: FenceType;
  inJumpOff: boolean;
  x: number | null;
  y: number | null;
  angle: number;
};

const TYPES: FenceType[] = ['VERTICAL', 'OXER', 'TRIPLE_BAR', 'WATER'];
/** How far a fence turns for each press, in degrees. */
const TURN = 15;
/** Where each new fence lands: this far along from the last one, in metres. */
const SPACING = 10;

let counter = 0;
const key = () => `f${++counter}`;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** An angle as -165…180. */
const normal = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180 || 0;
/** A whole number, or null when blank or not one. */
const whole = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : null);

/**
 * The course plan of a show-jumping class: its times allowed, its fences in the order they are
 * jumped (each with a number, a type and whether it is in the jump-off), and where each stands in
 * the arena. Fences are dragged on the plan, or moved a metre at a time with the arrow keys.
 */
export function ArenaForm({
  eventId,
  jumping,
  save,
}: {
  eventId: string;
  jumping: JumpingClass;
  save: (
    locale: string,
    eventId: string,
    competitionId: string,
    input: ArenaInput,
  ) => Promise<{ error: 'invalid' | 'generic'; message?: string }>;
}) {
  const t = useTranslations('organiser.arena');
  const locale = useLocale();
  const id = useId();
  const [timeAllowed, setTimeAllowed] = useState(String(jumping.timeAllowedS ?? ''));
  const [jumpOffTime, setJumpOffTime] = useState(String(jumping.jumpOffTimeAllowedS ?? ''));
  const [length, setLength] = useState(String(jumping.arena.lengthM));
  const [width, setWidth] = useState(String(jumping.arena.widthM));
  const [fences, setFences] = useState<Draft[]>(() =>
    jumping.fences.map((f) => ({ ...f, key: key() })),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (problems.length) alertRef.current?.focus();
  }, [problems]);

  const arena = {
    lengthM: clamp(whole(length) ?? jumping.arena.lengthM, 20, 200),
    widthM: clamp(whole(width) ?? jumping.arena.widthM, 20, 200),
  };
  const name = (f: Draft, i: number) => f.number.trim() || String(i + 1);
  const set = (k: string, change: Partial<Draft>) =>
    setFences((all) => all.map((f) => (f.key === k ? { ...f, ...change } : f)));
  const moveTo = (k: string, x: number, y: number) =>
    set(k, {
      x: Math.round(clamp(x, 0, arena.lengthM)),
      y: Math.round(clamp(y, 0, arena.widthM)),
    });

  function addFence() {
    setFences((all) => {
      const last = all.findLast((f) => f.x !== null && f.y !== null);
      const numbers = all.map((f) => Number.parseInt(f.number, 10)).filter(Number.isFinite);
      let x = last ? last.x! + SPACING : SPACING;
      let y = last ? last.y! : Math.round(arena.widthM / 2);
      if (x > arena.lengthM - 5) [x, y] = [SPACING, (y + SPACING) % arena.widthM];
      const next = String(numbers.length ? Math.max(...numbers) + 1 : 1);
      return [
        ...all,
        { key: key(), number: next, type: 'VERTICAL', inJumpOff: false, x, y, angle: 0 },
      ];
    });
  }
  function reorder(index: number, by: -1 | 1) {
    setFences((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by]!, next[index]!];
      return next;
    });
  }

  /** The pointer's place on the plan, in metres. */
  const metres = (clientX: number, clientY: number) => {
    const matrix = svg.current?.getScreenCTM()?.inverse();
    if (!matrix) return null;
    return new DOMPoint(clientX, clientY).matrixTransform(matrix);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const found: string[] = [];
    const seconds = (v: string) => (v.trim() === '' ? null : whole(v));
    const allowed = seconds(timeAllowed);
    const jumpOff = seconds(jumpOffTime);
    const numbers = fences.map((f) => f.number.trim());
    if (
      (timeAllowed.trim() && allowed === null) ||
      (allowed !== null && (allowed < 20 || allowed > 300))
    )
      found.push('timeAllowed');
    if (
      (jumpOffTime.trim() && jumpOff === null) ||
      (jumpOff !== null && (jumpOff < 20 || jumpOff > 300))
    )
      found.push('jumpOffTime');
    if ([length, width].some((v) => (whole(v) ?? 0) < 20 || (whole(v) ?? 0) > 200))
      found.push('arena');
    if (numbers.some((n) => !n || n.length > 4)) found.push('number');
    else if (new Set(numbers).size !== numbers.length) found.push('duplicate');
    setProblems(found.map((p) => t(`errors.${p}` as 'errors.number')));
    if (found.length) return;
    startTransition(async () => {
      const failed = await save(locale, eventId, jumping.competitionId, {
        timeAllowedS: allowed,
        jumpOffTimeAllowedS: jumpOff,
        arenaLengthM: arena.lengthM,
        arenaWidthM: arena.widthM,
        fences: fences.map((f) => ({
          id: f.id,
          number: f.number.trim(),
          type: f.type,
          inJumpOff: f.inJumpOff,
          x: f.x,
          y: f.y,
          angle: f.angle,
        })),
      });
      setProblems([failed.error === 'invalid' && failed.message ? failed.message : t('failed')]);
    });
  }

  const field = (label: string, value: string, onChange: (v: string) => void, hint?: string) => (
    <div className="grid content-start gap-1.5">
      <label htmlFor={`${id}-${label}`} className={fieldLabel}>
        {label}
      </label>
      <input
        id={`${id}-${label}`}
        inputMode="numeric"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={control}
      />
      {hint && <small className="text-[12.5px] text-muted-foreground">{hint}</small>}
    </div>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-8">
      {problems.length > 0 && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text outline-none"
        >
          <p>{t('errors.title')}</p>
          <ul className="mt-1 list-disc ps-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {field(t('timeAllowed'), timeAllowed, setTimeAllowed)}
        {field(t('jumpOffTime'), jumpOffTime, setJumpOffTime)}
        {field(t('length'), length, setLength)}
        {field(t('width'), width, setWidth)}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section className="grid gap-3" aria-labelledby={`${id}-fences`}>
          <div>
            <h2 id={`${id}-fences`} className="text-[24px] font-bold">
              {t('fences')}
            </h2>
            <p className="text-[14px] text-muted-foreground">{t('fencesHint')}</p>
          </div>
          {fences.length === 0 && (
            <p className="rounded-md border border-dashed px-4 py-3 text-[14px] text-muted-foreground">
              {t('noFences')}
            </p>
          )}
          <ol aria-label={t('fenceList')} className="grid gap-2">
            {fences.map((f, i) => {
              const n = name(f, i);
              const fid = `${id}-${f.key}`;
              const icon =
                'grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40';
              return (
                <li
                  key={f.key}
                  className="grid grid-cols-[2rem_4.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-2 rounded-[10px] border bg-card px-3 py-2.5"
                >
                  <span className="font-heading text-[15px] font-bold text-muted-foreground tabular-nums">
                    {i + 1}.
                  </span>
                  <input
                    aria-label={t('number', { n: i + 1 })}
                    value={f.number}
                    maxLength={4}
                    dir="ltr"
                    onChange={(e) => set(f.key, { number: e.target.value })}
                    className={cn(control, 'h-9 text-center font-heading font-bold')}
                  />
                  <select
                    aria-label={t('type', { n })}
                    value={f.type}
                    onChange={(e) => set(f.key, { type: e.target.value as FenceType })}
                    className={cn(control, 'h-9')}
                  >
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {t(`types.${type}`)}
                      </option>
                    ))}
                  </select>
                  <div className="col-span-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[14px]">
                      <input
                        id={`${fid}-jo`}
                        type="checkbox"
                        checked={f.inJumpOff}
                        aria-label={t('inJumpOffOf', { n })}
                        onChange={(e) => set(f.key, { inJumpOff: e.target.checked })}
                        className="size-4 accent-primary"
                      />
                      <label htmlFor={`${fid}-jo`} aria-hidden="true">
                        {t('inJumpOff')}
                      </label>
                    </span>
                    <span className="flex items-center">
                      <button
                        type="button"
                        aria-label={t('turnLeft', { n })}
                        title={t('turnLeft', { n })}
                        onClick={() => set(f.key, { angle: normal(f.angle - TURN) })}
                        className={icon}
                      >
                        <RotateCcw aria-hidden="true" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('turnRight', { n })}
                        title={t('turnRight', { n })}
                        onClick={() => set(f.key, { angle: normal(f.angle + TURN) })}
                        className={icon}
                      >
                        <RotateCw aria-hidden="true" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('earlier', { n })}
                        title={t('earlier', { n })}
                        disabled={i === 0}
                        onClick={() => reorder(i, -1)}
                        className={icon}
                      >
                        <ArrowUp aria-hidden="true" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('later', { n })}
                        title={t('later', { n })}
                        disabled={i === fences.length - 1}
                        onClick={() => reorder(i, 1)}
                        className={icon}
                      >
                        <ArrowDown aria-hidden="true" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('remove', { n })}
                        title={t('remove', { n })}
                        onClick={() => setFences((all) => all.filter((x) => x.key !== f.key))}
                        className={cn(icon, 'text-muted-foreground hover:text-live-text')}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    </span>
                    {(f.x === null || f.y === null) && (
                      <button
                        type="button"
                        onClick={() => moveTo(f.key, arena.lengthM / 2, arena.widthM / 2)}
                        className="text-[13.5px] font-semibold text-link hover:underline"
                      >
                        {t('place', { n })}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={addFence}
            className={cn(quietButton, 'justify-self-start')}
          >
            <Plus aria-hidden="true" className="size-4" />
            {t('add')}
          </button>
        </section>

        <section className="grid gap-2 lg:sticky lg:top-20" aria-labelledby={`${id}-plan`}>
          <h2 id={`${id}-plan`} className="text-[24px] font-bold">
            {t('plan')}
          </h2>
          <p className="text-[14px] text-muted-foreground">{t('planHint')}</p>
          <div
            className="touch-none rounded-[10px] border bg-card p-3"
            onPointerMove={(e) => {
              if (!dragging) return;
              const p = metres(e.clientX, e.clientY);
              if (p) moveTo(dragging, p.x, p.y);
            }}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
          >
            <ArenaPlan
              ref={svg}
              arena={arena}
              label={t('plan')}
              fences={fences.map((f, i) => ({ ...f, id: f.key, number: name(f, i) }))}
            >
              {fences.map((f, i) =>
                f.x === null || f.y === null ? null : (
                  <g key={f.key}>
                    <circle
                      role="button"
                      tabIndex={0}
                      aria-label={t('handle', { n: name(f, i), x: f.x, y: f.y })}
                      cx={f.x}
                      cy={f.y}
                      r={4.5}
                      className={cn(
                        'cursor-grab fill-transparent stroke-transparent outline-none focus-visible:stroke-ring',
                        dragging === f.key && 'cursor-grabbing stroke-ring',
                      )}
                      strokeWidth={0.5}
                      onPointerDown={(e) => {
                        e.currentTarget.focus();
                        setDragging(f.key);
                      }}
                      onKeyDown={(e) => {
                        const step = e.shiftKey ? 5 : 1;
                        const by = {
                          ArrowLeft: [-step, 0],
                          ArrowRight: [step, 0],
                          ArrowUp: [0, -step],
                          ArrowDown: [0, step],
                        }[e.key];
                        if (by) {
                          e.preventDefault();
                          moveTo(f.key, f.x! + by[0]!, f.y! + by[1]!);
                        } else if (e.key === 'r' || e.key === 'R') {
                          e.preventDefault();
                          set(f.key, { angle: normal(f.angle + (e.shiftKey ? -TURN : TURN)) });
                        }
                      }}
                    />
                  </g>
                ),
              )}
            </ArenaPlan>
          </div>
          <p className="text-[12.5px] text-muted-foreground">{t('keys')}</p>
        </section>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {t('save')}
        </button>
      </div>
    </form>
  );
}
