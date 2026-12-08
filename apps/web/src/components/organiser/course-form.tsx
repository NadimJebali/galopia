'use client';

import { Info, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { SubmitButton } from '@/components/auth/fields';
import { Link } from '@/i18n/navigation';
import type { Course, CourseInput } from '@/lib/api/client';
import { control, fieldLabel, quietButton } from './styles';

type LoopDraft = { key: string; id?: string; distanceKm: string; restMinutes: string };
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

/** Loops, checkpoints and rules of one endurance competition. Mirrors the API's checks. */
export function CourseForm({
  eventId,
  course,
  save,
}: {
  eventId: string;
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
        }))
      : [{ key: key(), distanceKm: '', restMinutes: '0' }],
  );
  const [checkpoints, setCheckpoints] = useState<CheckpointDraft[]>(() =>
    course.gates
      .filter((g) => g.kind === 'CHECKPOINT')
      .map((g) => ({ key: g.id, id: g.id, distanceKm: String(g.distanceKm) })),
  );
  const [heartRate, setHeartRate] = useState(String(course.rules.heartRateLimit));
  const [presentation, setPresentation] = useState(String(course.rules.presentationMinutes));
  const [problems, setProblems] = useState<Problem[]>([]);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (problems.length) alertRef.current?.focus();
  }, [problems]);

  const total = tenth(loops.reduce((sum, l) => sum + (num(l.distanceKm) || 0), 0));
  const setLoop = (k: string, change: Partial<LoopDraft>) =>
    setLoops((all) => all.map((l) => (l.key === k ? { ...l, ...change } : l)));

  function addLoop() {
    // The loop that was last now ends at a vet gate, so it gets the suggested rest.
    setLoops((all) => [
      ...all.map((l, i) =>
        i === all.length - 1 && l.restMinutes === '0'
          ? { ...l, restMinutes: String(course.defaults.restMinutes) }
          : l,
      ),
      { key: key(), distanceKm: '', restMinutes: '0' },
    ]);
  }
  function removeLoop(k: string) {
    setLoops((all) => {
      const left = all.filter((l) => l.key !== k);
      return left.map((l, i) => (i === left.length - 1 ? { ...l, restMinutes: '0' } : l));
    });
  }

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
    const hr = num(heartRate);
    const pres = num(presentation);
    if (!(
      Number.isInteger(hr) &&
      hr >= 40 &&
      hr <= 80 &&
      Number.isInteger(pres) &&
      pres >= 5 &&
      pres <= 60
    ))
      found.push({ key: 'rules' });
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
        rules: { heartRateLimit: num(heartRate), presentationMinutes: num(presentation) },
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
                    onChange: (v) => setLoop(loop.key, { restMinutes: v }),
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
        <div className="grid grid-cols-2 gap-3 max-[600px]:grid-cols-1">
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-hr`} className={fieldLabel}>
              {t('heartRate')}
            </label>
            {number({ id: `${id}-hr`, value: heartRate, onChange: setHeartRate })}
            <small className="text-[12.5px] text-muted-foreground">
              {t('defaultValue', { value: course.defaults.heartRateLimit })}
            </small>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-pres`} className={fieldLabel}>
              {t('presentation')}
            </label>
            {number({ id: `${id}-pres`, value: presentation, onChange: setPresentation })}
            <small className="text-[12.5px] text-muted-foreground">
              {t('defaultValue', { value: course.defaults.presentationMinutes })}
            </small>
          </div>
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
