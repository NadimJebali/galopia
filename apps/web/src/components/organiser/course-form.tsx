'use client';

import { Info, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { SubmitButton } from '@/components/auth/fields';
import { Link } from '@/i18n/navigation';
import type { Course, CourseInput } from '@/lib/api/client';
import { control, fieldLabel, quietButton } from './styles';

type LoopDraft = {
  key: string;
  id?: string;
  distanceKm: string;
  restMinutes: string;
  /** The organiser chose this rest: it no longer follows the loop's distance. */
  restChosen: boolean;
};
type CheckpointDraft = { key: string; id?: string; distanceKm: string };
type Problem =
  | {
      key:
        | 'loopDistance'
        | 'checkpoint'
        | 'checkpointTwice'
        | 'rest'
        | 'rules'
        | 'noDistance'
        | 'generic';
    }
  | { key: 'total'; total: number; distance: number };

let nextKey = 0;
const key = () => `k${nextKey++}`;
const tenth = (n: number) => Math.round(n * 10) / 10;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const between = (n: number, min: number, max: number) => n >= min && n <= max;

/**
 * The FEI's minimum hold after a loop (816.8): 30 minutes after a loop under 30 km, a minute per
 * km from 30 km, and no hold over 60 minutes in a one-day ride.
 */
function feiRest(distanceKm: number, fallback: number) {
  if (!(distanceKm > 0)) return fallback;
  return distanceKm < 30 ? 30 : Math.min(60, Math.round(distanceKm));
}

/** CEI 2*, 3* and championships need at least one hold of 50 minutes or more (816.8). */
const needsLongHold = (competitionClass: string) =>
  /[23]\s*\*/.test(competitionClass) || /champion/i.test(competitionClass);

/** Loops, checkpoints and rules of one endurance competition. Mirrors the API's checks. */
export function CourseForm({
  eventId,
  competitionClass,
  course,
  save,
}: {
  eventId: string;
  /** As the organiser wrote it, e.g. "CEI 2*". */
  competitionClass: string;
  course: Course;
  save: (
    locale: string,
    eventId: string,
    competitionId: string,
    input: CourseInput,
  ) => Promise<{ error: 'invalid' | 'generic'; message?: string }>;
}) {
  const t = useTranslations('course');
  const locale = useLocale();
  const id = useId();
  const [loops, setLoops] = useState<LoopDraft[]>(() =>
    course.loops.length
      ? course.loops.map((l) => ({
          key: l.id,
          id: l.id,
          distanceKm: String(l.distanceKm),
          restMinutes: String(l.restMinutes),
          restChosen: true,
        }))
      : [{ key: key(), distanceKm: '', restMinutes: '0', restChosen: false }],
  );
  const [checkpoints, setCheckpoints] = useState<CheckpointDraft[]>(() =>
    course.gates
      .filter((g) => g.kind === 'CHECKPOINT')
      .map((g) => ({ key: g.id, id: g.id, distanceKm: String(g.distanceKm) })),
  );
  const [heartRate, setHeartRate] = useState(String(course.rules.heartRateLimit));
  const [presentation, setPresentation] = useState(String(course.rules.presentationMinutes));
  const [finalPresentation, setFinalPresentation] = useState(
    String(course.rules.finalPresentationMinutes),
  );
  const [maxSpeed, setMaxSpeed] = useState(String(course.rules.maxSpeedKmh ?? ''));
  const [timeLimit, setTimeLimit] = useState(String(course.rules.timeLimitMinutes ?? ''));
  const [problems, setProblems] = useState<Problem[]>([]);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (problems.length) alertRef.current?.focus();
  }, [problems]);

  const total = tenth(loops.reduce((sum, l) => sum + (num(l.distanceKm) || 0), 0));
  const suggestedRest = (l: LoopDraft) =>
    String(feiRest(num(l.distanceKm), course.defaults.restMinutes));
  const setLoop = (k: string, change: Partial<LoopDraft>) =>
    setLoops((all) =>
      all.map((l, i) => {
        if (l.key !== k) return l;
        const next = { ...l, ...change };
        // Until the organiser picks a rest, it follows the FEI's for the loop's distance.
        const followsDistance = !next.restChosen && i < all.length - 1;
        return followsDistance ? { ...next, restMinutes: suggestedRest(next) } : next;
      }),
    );

  function addLoop() {
    // The loop that was last now ends at a vet gate, so it gets the suggested rest.
    setLoops((all) => [
      ...all.map((l, i) =>
        i === all.length - 1 && (!l.restChosen || l.restMinutes === '0')
          ? { ...l, restMinutes: suggestedRest(l), restChosen: false }
          : l,
      ),
      { key: key(), distanceKm: '', restMinutes: '0', restChosen: false },
    ]);
  }
  function removeLoop(k: string) {
    setLoops((all) => {
      const left = all.filter((l) => l.key !== k);
      return left.map((l, i) =>
        i === left.length - 1 ? { ...l, restMinutes: '0', restChosen: false } : l,
      );
    });
  }
  // Only a warning: an event's own rules may differ, and the organiser decides.
  const longHoldMissing =
    needsLongHold(competitionClass) &&
    loops.length > 1 &&
    !loops.slice(0, -1).some((l) => num(l.restMinutes) >= 50);

  function check(): Problem[] {
    const found: Problem[] = [];
    if (course.distanceKm === null) return [{ key: 'noDistance' }];
    if (loops.some((l) => !(num(l.distanceKm) > 0))) found.push({ key: 'loopDistance' });
    else if (total !== tenth(course.distanceKm))
      found.push({ key: 'total', total, distance: course.distanceKm });
    if (loops.some((l) => !(num(l.restMinutes) >= 0 && num(l.restMinutes) <= 120)))
      found.push({ key: 'rest' });
    let at = 0;
    const ends = loops.map((l) => (at = tenth(at + (num(l.distanceKm) || 0))));
    const marks = checkpoints.map((c) => tenth(num(c.distanceKm)));
    if (marks.some((m) => !(m > 0) || m >= total || ends.includes(m)))
      found.push({ key: 'checkpoint' });
    if (new Set(marks).size !== marks.length) found.push({ key: 'checkpointTwice' });
    const minutes = [num(presentation), num(finalPresentation)];
    const speed = num(maxSpeed);
    const limit = num(timeLimit);
    const rulesOk =
      Number.isInteger(num(heartRate)) &&
      between(num(heartRate), 40, 80) &&
      minutes.every((m) => Number.isInteger(m) && between(m, 5, 60)) &&
      (maxSpeed.trim() === '' || between(speed, 8, 40)) &&
      (timeLimit.trim() === '' || (Number.isInteger(limit) && between(limit, 30, 1440)));
    if (!rulesOk) found.push({ key: 'rules' });
    return found;
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = check();
    setProblems(found);
    if (found.length) return;
    startTransition(async () => {
      const result = await save(locale, eventId, course.competitionId, {
        loops: loops.map((l) => ({
          id: l.id,
          distanceKm: num(l.distanceKm),
          restMinutes: num(l.restMinutes),
        })),
        checkpoints: checkpoints.map((c) => ({ id: c.id, distanceKm: num(c.distanceKm) })),
        rules: {
          heartRateLimit: num(heartRate),
          presentationMinutes: num(presentation),
          finalPresentationMinutes: num(finalPresentation),
          maxSpeedKmh: maxSpeed.trim() === '' ? null : num(maxSpeed),
          timeLimitMinutes: timeLimit.trim() === '' ? null : num(timeLimit),
        },
      });
      if (result) setProblems([{ key: 'generic' }]);
    });
  }

  const number = (props: {
    id: string;
    value: string;
    onChange: (v: string) => void;
    step?: string;
  }) => (
    <input
      id={props.id}
      type="number"
      inputMode="decimal"
      dir="ltr"
      min="0"
      step={props.step ?? '1'}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      className={control}
    />
  );

  const rule = (
    name: string,
    label: 'heartRate' | 'presentation' | 'finalPresentation' | 'maxSpeed' | 'timeLimit',
    value: string,
    onChange: (v: string) => void,
    hint: string,
    step?: string,
  ) => (
    <div className="grid content-start gap-1.5">
      <label htmlFor={`${id}-${name}`} className={fieldLabel}>
        {t(label)}
      </label>
      {number({ id: `${id}-${name}`, value, onChange, step })}
      <small className="text-[12.5px] text-muted-foreground">{hint}</small>
    </div>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-8">
      <p className="flex gap-2.5 rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-[14px]">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-text" />
        {t('defaultsNote')}
      </p>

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
              <li key={p.key}>
                {p.key === 'total'
                  ? t('errors.total', { total: p.total, distance: p.distance })
                  : t(`errors.${p.key}`)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="grid gap-3" aria-labelledby={`${id}-loops`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id={`${id}-loops`} className="text-[24px] font-bold">
              {t('loops')}
            </h2>
            <p className="text-[14px] text-muted-foreground">{t('loopsHint')}</p>
          </div>
          <p className="font-heading text-[18px] font-bold tabular-nums" aria-live="polite">
            {t('total', { total, distance: course.distanceKm ?? '—' })}
          </p>
        </div>
        {loops.map((loop, index) => {
          const last = index === loops.length - 1;
          const lid = `${id}-${loop.key}`;
          return (
            <fieldset
              key={loop.key}
              className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 rounded-lg border bg-card p-4 max-[600px]:grid-cols-2"
            >
              <legend className="px-1 font-heading text-[17px] font-bold">
                {t('loop', { n: index + 1 })}
              </legend>
              <div className="grid gap-1.5">
                <label htmlFor={`${lid}-km`} className={fieldLabel}>
                  {t('distance')}
                </label>
                {number({
                  id: `${lid}-km`,
                  value: loop.distanceKm,
                  step: '0.1',
                  onChange: (v) => setLoop(loop.key, { distanceKm: v }),
                })}
              </div>
              {last ? (
                <p className="flex h-[42px] items-center font-semibold text-muted-foreground">
                  {t('finish')}
                </p>
              ) : (
                <div className="grid gap-1.5">
                  <label htmlFor={`${lid}-rest`} className={fieldLabel}>
                    {t('restAfter')}
                  </label>
                  {number({
                    id: `${lid}-rest`,
                    value: loop.restMinutes,
                    onChange: (v) => setLoop(loop.key, { restMinutes: v, restChosen: true }),
                  })}
                </div>
              )}
              {loops.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeLoop(loop.key)}
                  className="inline-flex h-[42px] items-center gap-1.5 text-[13.5px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t('remove')}
                </button>
              ) : (
                <span />
              )}
            </fieldset>
          );
        })}
        {longHoldMissing && (
          <p
            role="status"
            className="flex gap-2.5 rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-[14px]"
          >
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-text" />
            {t('holdWarning')}
          </p>
        )}
        <button type="button" onClick={addLoop} className={`${quietButton} justify-self-start`}>
          <Plus aria-hidden="true" className="size-4" />
          {t('addLoop')}
        </button>
      </section>

      <section className="grid gap-3" aria-labelledby={`${id}-checkpoints`}>
        <div>
          <h2 id={`${id}-checkpoints`} className="text-[24px] font-bold">
            {t('checkpoints')}
          </h2>
          <p className="text-[14px] text-muted-foreground">{t('checkpointsHint')}</p>
        </div>
        {checkpoints.map((c, index) => (
          <fieldset
            key={c.key}
            className="grid grid-cols-[1fr_auto] items-end gap-3 rounded-lg border bg-card p-4"
          >
            <legend className="px-1 font-heading text-[17px] font-bold">
              {t('checkpoint', { n: index + 1 })}
            </legend>
            <div className="grid gap-1.5">
              <label htmlFor={`${id}-${c.key}`} className={fieldLabel}>
                {t('fromStart')}
              </label>
              {number({
                id: `${id}-${c.key}`,
                value: c.distanceKm,
                step: '0.1',
                onChange: (v) =>
                  setCheckpoints((all) =>
                    all.map((x) => (x.key === c.key ? { ...x, distanceKm: v } : x)),
                  ),
              })}
            </div>
            <button
              type="button"
              onClick={() => setCheckpoints((all) => all.filter((x) => x.key !== c.key))}
              className="inline-flex h-[42px] items-center gap-1.5 text-[13.5px] font-semibold text-muted-foreground hover:text-foreground"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              {t('remove')}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => setCheckpoints((all) => [...all, { key: key(), distanceKm: '' }])}
          className={`${quietButton} justify-self-start`}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('addCheckpoint')}
        </button>
      </section>

      <section className="grid gap-3" aria-labelledby={`${id}-rules`}>
        <h2 id={`${id}-rules`} className="text-[24px] font-bold">
          {t('rules')}
        </h2>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 max-[600px]:grid-cols-1">
          {rule(
            'hr',
            'heartRate',
            heartRate,
            setHeartRate,
            t('defaultValue', { value: course.defaults.heartRateLimit }),
          )}
          {rule(
            'pres',
            'presentation',
            presentation,
            setPresentation,
            t('defaultValue', { value: course.defaults.presentationMinutes }),
          )}
          {rule(
            'final',
            'finalPresentation',
            finalPresentation,
            setFinalPresentation,
            t('defaultValue', { value: course.defaults.finalPresentationMinutes }),
          )}
          <span className="max-[600px]:hidden" />
          {rule('speed', 'maxSpeed', maxSpeed, setMaxSpeed, t('optional'), '0.1')}
          {rule('limit', 'timeLimit', timeLimit, setTimeLimit, t('optional'))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t pt-5">
        <SubmitButton busy={pending}>{t('save')}</SubmitButton>
        <Link
          href={`/organiser/events/${eventId}`}
          className="font-semibold text-muted-foreground hover:underline"
        >
          {t('cancel')}
        </Link>
      </div>
    </form>
  );
}
