'use client';

import { Shuffle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { Silks } from '@/components/racing/silks';
import { silksLabel } from '@/components/racing/silks-label';
import type { Locale } from '@/i18n/routing';
import type { Race, RaceCardInput } from '@/lib/api/client';
import { SILK_COLOURS, silkColourName, type SilkColour } from '@/lib/racing';
import { cn } from '@/lib/utils';
import { control, fieldLabel, primaryButton, quietButton } from './styles';

type Going = NonNullable<Race['going']>;
type Pattern = NonNullable<Race['runners'][number]['silks']>['pattern'];
const GOINGS: Going[] = ['HEAVY', 'SOFT', 'GOOD_TO_SOFT', 'GOOD', 'GOOD_TO_FIRM', 'FIRM'];
const PATTERNS: Pattern[] = ['PLAIN', 'HOOP', 'SASH', 'QUARTERS', 'STRIPES'];
const COLOURS = Object.keys(SILK_COLOURS) as SilkColour[];

type Draft = {
  entryId: string;
  trainer: string;
  draw: string;
  weightKg: string;
  rating: string;
  colour: string; // hex, or '' for no silks
  secondColour: string;
  pattern: Pattern;
};

/** A fair shuffle (Fisher–Yates) on the browser's random numbers. */
function shuffled(n: number) {
  const stalls = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
    [stalls[i], stalls[j]] = [stalls[j]!, stalls[i]!];
  }
  return stalls;
}

const capitalise = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

const number = (v: string) => (v.trim() === '' ? null : Number(v.trim().replace(',', '.')));

/**
 * A race's card: its distance and going, and each runner's trainer, draw, weight, rating and
 * silks. The draw is made at random with one button, then can be changed by hand.
 */
export function RaceCardForm({
  eventId,
  race,
  save,
}: {
  eventId: string;
  race: Race;
  save: (
    locale: string,
    eventId: string,
    competitionId: string,
    input: RaceCardInput,
  ) => Promise<{ error: 'invalid' | 'generic'; message?: string }>;
}) {
  const t = useTranslations('organiser.raceCard');
  const tr = useTranslations('racing');
  const locale = useLocale() as Locale;
  const id = useId();
  const entered = race.runners
    .filter((r) => r.entry.status === 'ENTERED')
    .toSorted((a, b) => (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity));
  const [distance, setDistance] = useState(String(race.distanceM ?? ''));
  const [going, setGoing] = useState<Going | ''>(race.going ?? '');
  const [runners, setRunners] = useState<Draft[]>(() =>
    entered.map((r) => ({
      entryId: r.entry.id,
      trainer: r.trainer ?? '',
      draw: String(r.draw ?? ''),
      weightKg: String(r.weightKg ?? ''),
      rating: String(r.rating ?? ''),
      colour: r.silks?.colour ?? '',
      secondColour: r.silks?.secondColour ?? SILK_COLOURS.white,
      pattern: r.silks?.pattern ?? 'PLAIN',
    })),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (problems.length) alertRef.current?.focus();
  }, [problems]);

  const set = (entryId: string, change: Partial<Draft>) =>
    setRunners((all) => all.map((r) => (r.entryId === entryId ? { ...r, ...change } : r)));
  const draw = () => {
    const stalls = shuffled(runners.length);
    setRunners((all) => all.map((r, i) => ({ ...r, draw: String(stalls[i]) })));
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = new Set<string>();
    const distanceM = number(distance);
    if (distanceM !== null && (!Number.isInteger(distanceM) || distanceM < 400 || distanceM > 8000))
      found.add('distance');
    const input = runners.map((r) => {
      const drawn = number(r.draw);
      const weight = number(r.weightKg);
      const rating = number(r.rating);
      if (drawn !== null && (!Number.isInteger(drawn) || drawn < 1 || drawn > 40))
        found.add('draw');
      if (weight !== null && (!Number.isInteger(weight * 2) || weight < 40 || weight > 80))
        found.add('weight');
      if (rating !== null && (!Number.isInteger(rating) || rating < 0 || rating > 150))
        found.add('rating');
      return {
        entryId: r.entryId,
        trainer: r.trainer.trim() || null,
        draw: drawn,
        weightKg: weight,
        rating,
        silks: r.colour
          ? {
              colour: r.colour,
              secondColour: r.pattern === 'PLAIN' ? null : r.secondColour,
              pattern: r.pattern,
            }
          : null,
      };
    });
    const draws = input.flatMap((r) => (r.draw === null ? [] : [r.draw]));
    if (new Set(draws).size !== draws.length) found.add('sameDraw');
    setProblems([...found].map((p) => t(`errors.${p}` as 'errors.draw')));
    if (found.size) return;
    startTransition(async () => {
      const failed = await save(locale, eventId, race.competitionId, {
        distanceM,
        going: going || null,
        runners: input,
      });
      setProblems([failed.error === 'invalid' && failed.message ? failed.message : t('failed')]);
    });
  }

  const colourOptions = (current: string) => (
    <>
      {COLOURS.map((c) => (
        <option key={c} value={SILK_COLOURS[c]}>
          {capitalise(tr(`colours.${c}`), locale)}
        </option>
      ))}
      {current && !silkColourName(current) && <option value={current}>{tr('otherColour')}</option>}
    </>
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

      <div className="grid max-w-[560px] grid-cols-2 gap-4">
        <div className="grid content-start gap-1.5">
          <label htmlFor={`${id}-distance`} className={fieldLabel}>
            {t('distance')}
          </label>
          <input
            id={`${id}-distance`}
            inputMode="numeric"
            dir="ltr"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            className={control}
          />
        </div>
        <div className="grid content-start gap-1.5">
          <label htmlFor={`${id}-going`} className={fieldLabel}>
            {t('going')}
          </label>
          <select
            id={`${id}-going`}
            value={going}
            onChange={(e) => setGoing(e.target.value as Going | '')}
            className={control}
          >
            <option value="">{t('notGiven')}</option>
            {GOINGS.map((g) => (
              <option key={g} value={g}>
                {tr(`going.${g}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="grid gap-3" aria-labelledby={`${id}-runners`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id={`${id}-runners`} className="text-[24px] font-bold">
              {t('runners')}
            </h2>
            <p className="text-[14px] text-muted-foreground">{t('runnersHint')}</p>
          </div>
          <button type="button" onClick={draw} className={quietButton}>
            <Shuffle aria-hidden="true" className="size-4" />
            {t('draw')}
          </button>
        </div>
        {runners.length === 0 && (
          <p className="rounded-md border border-dashed px-4 py-3 text-[14px] text-muted-foreground">
            {t('noRunners')}
          </p>
        )}
        {runners.map((r) => {
          const runner = entered.find((x) => x.entry.id === r.entryId)!;
          const horse = runner.entry.horse.name[locale];
          const rid = `${id}-${r.entryId}`;
          const field = (
            key: 'trainer' | 'draw' | 'weightKg' | 'rating',
            label: string,
            name: string,
          ) => (
            <div
              className={cn(
                'grid content-start gap-1.5',
                key === 'trainer' && 'col-span-2 sm:col-span-1',
              )}
            >
              <label htmlFor={`${rid}-${key}`} className={fieldLabel}>
                {label}
              </label>
              <input
                id={`${rid}-${key}`}
                aria-label={name}
                inputMode={key === 'trainer' ? undefined : 'decimal'}
                dir={key === 'trainer' ? undefined : 'ltr'}
                value={r[key]}
                onChange={(e) => set(r.entryId, { [key]: e.target.value })}
                className={control}
              />
            </div>
          );
          const select = (
            key: 'colour' | 'secondColour' | 'pattern',
            label: string,
            name: string,
            disabled: boolean,
            options: React.ReactNode,
          ) => (
            <div className="grid content-start gap-1.5">
              <label htmlFor={`${rid}-${key}`} className={fieldLabel}>
                {label}
              </label>
              <select
                id={`${rid}-${key}`}
                aria-label={name}
                value={r[key]}
                disabled={disabled}
                onChange={(e) => set(r.entryId, { [key]: e.target.value })}
                className={control}
              >
                {options}
              </select>
            </div>
          );
          const silks = r.colour
            ? {
                colour: r.colour,
                secondColour: r.pattern === 'PLAIN' ? null : r.secondColour,
                pattern: r.pattern,
              }
            : null;
          return (
            <fieldset
              key={r.entryId}
              className="grid gap-3 rounded-[10px] border bg-card px-4 py-3.5"
            >
              <legend className="sr-only">{horse}</legend>
              <div className="flex items-center gap-3">
                <span className="w-8 text-end font-heading text-[18px] font-bold tabular-nums">
                  {runner.entry.bib ?? '—'}
                </span>
                <Silks silks={silks} label={silksLabel(tr, silks)} />
                <span className="grid">
                  <b className="font-semibold">{horse}</b>
                  <span className="text-[13.5px] text-muted-foreground">
                    {runner.entry.rider.name[locale]}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
                {field('trainer', tr('trainer'), t('trainerOf', { horse }))}
                {field('draw', tr('draw'), t('drawFor', { horse }))}
                {field('weightKg', t('weight'), t('weightFor', { horse }))}
                {field('rating', tr('rating'), t('ratingFor', { horse }))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {select(
                  'colour',
                  t('colour'),
                  t('colourFor', { horse }),
                  false,
                  <>
                    <option value="">{t('noSilks')}</option>
                    {colourOptions(r.colour)}
                  </>,
                )}
                {select(
                  'pattern',
                  t('pattern'),
                  t('patternFor', { horse }),
                  !r.colour,
                  PATTERNS.map((p) => (
                    <option key={p} value={p}>
                      {t(`patterns.${p}`)}
                    </option>
                  )),
                )}
                {select(
                  'secondColour',
                  t('secondColour'),
                  t('secondColourFor', { horse }),
                  !r.colour || r.pattern === 'PLAIN',
                  colourOptions(r.secondColour),
                )}
              </div>
            </fieldset>
          );
        })}
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {t('save')}
        </button>
      </div>
    </form>
  );
}
