'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { saveRaceResult } from '@/app/[locale]/organiser/actions';
import { Silks } from '@/components/racing/silks';
import { silksLabel } from '@/components/racing/silks-label';
import type { Locale } from '@/i18n/routing';
import type { Race, RaceResultInput } from '@/lib/api/client';
import { formatLengths, formatRaceTime, parseRaceTime } from '@/lib/racing';
import { cn } from '@/lib/utils';
import { control, primaryButton } from './styles';

type Outcome = RaceResultInput['runners'][number]['outcome'];
type Margin = NonNullable<RaceResultInput['runners'][number]['margin']>;
const OUTCOMES: Outcome[] = [
  'FINISHED',
  'PULLED_UP',
  'FELL',
  'UNSEATED',
  'BROUGHT_DOWN',
  'REFUSED',
  'DISQUALIFIED',
  'NON_RUNNER',
];
const MARGINS: Margin[] = [
  'DEAD_HEAT',
  'NOSE',
  'SHORT_HEAD',
  'HEAD',
  'SHORT_NECK',
  'NECK',
  'LENGTHS',
  'DISTANCE',
];
/** The lengths offered: quarters to 2, halves to 5, then whole lengths. */
const LENGTHS = [
  0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
  15, 16, 17, 18, 19, 20, 25, 30,
];

type Draft = {
  entryId: string;
  outcome: Outcome;
  margin: Margin | '';
  lengths: string;
  time: string;
};

/**
 * A race's result, as the organiser enters it after the race: the runners arranged in the order
 * they finished, each finisher after the winner with its distance behind the horse in front, the
 * times known, and how the others didn't finish. Places are worked out as it is arranged.
 */
export function RaceResultForm({ eventId, race }: { eventId: string; race: Race }) {
  const t = useTranslations('organiser.raceResult');
  const tr = useTranslations('racing');
  const locale = useLocale() as Locale;
  const id = useId();
  const entered = race.runners.filter((r) => r.entry.status === 'ENTERED');
  const had = entered.some((r) => r.result);
  // The race's runners come in the finishing order once there's a result, else by number.
  const [rows, setRows] = useState<Draft[]>(() =>
    entered.map((r) => ({
      entryId: r.entry.id,
      outcome: r.result?.outcome ?? 'FINISHED',
      margin: r.result?.margin ?? '',
      lengths: r.result?.lengths != null ? String(r.result.lengths) : '',
      time: r.result?.time != null ? formatRaceTime(r.result.time) : '',
    })),
  );
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const runner = (entryId: string) => entered.find((r) => r.entry.id === entryId)!;

  const set = (entryId: string, change: Partial<Draft>) => {
    setStatus(null);
    setRows((all) => all.map((r) => (r.entryId === entryId ? { ...r, ...change } : r)));
  };
  const move = (index: number, by: -1 | 1) => {
    setStatus(null);
    setRows((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by]!, next[index]!];
      return next;
    });
  };

  // Places as arranged: a dead heat shares the place of the horse in front.
  const places = new Map<string, number>();
  let order = 0;
  let previous = 0;
  for (const r of rows) {
    if (r.outcome !== 'FINISHED') continue;
    order += 1;
    previous = order > 1 && r.margin === 'DEAD_HEAT' ? previous : order;
    places.set(r.entryId, previous);
  }
  const winner = rows.find((r) => r.outcome === 'FINISHED');

  const send = (input: RaceResultInput | null) =>
    startTransition(async () => {
      const failed = await saveRaceResult(eventId, race.competitionId, input);
      setStatus(
        failed
          ? { ok: false, text: failed.message ?? t('failed') }
          : { ok: true, text: t(input ? 'saved' : 'removed') },
      );
    });

  function submit(e: FormEvent) {
    e.preventDefault();
    const problems: string[] = [];
    const runners = rows.map((r) => {
      if (r.outcome !== 'FINISHED') return { entryId: r.entryId, outcome: r.outcome };
      const first = r === winner;
      const time = r.time.trim() ? parseRaceTime(r.time) : undefined;
      if (time === null) problems.push(t('badTime', { horse: name(r.entryId) }));
      if (first && time === undefined) problems.push(t('winnerTime'));
      if (!first && !r.margin) problems.push(t('marginNeeded', { horse: name(r.entryId) }));
      return {
        entryId: r.entryId,
        outcome: r.outcome,
        ...(!first && r.margin && { margin: r.margin }),
        ...(!first && r.margin === 'LENGTHS' && { lengths: Number(r.lengths || 1) }),
        ...(time != null && { time }),
      };
    });
    if (problems.length) return setStatus({ ok: false, text: problems.join(' ') });
    send({ runners });
  }
  const name = (entryId: string) => runner(entryId).entry.horse.name[locale];
  const icon = 'grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40';

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      <ol aria-label={t('order')} className="grid rounded-[10px] border bg-card">
        {rows.map((r, i) => {
          const x = runner(r.entryId);
          const horse = name(r.entryId);
          const finished = r.outcome === 'FINISHED';
          const first = r === winner;
          const rid = `${id}-${r.entryId}`;
          return (
            <li
              key={r.entryId}
              className="relative grid gap-3 border-t px-4 py-3 first:border-t-0 md:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'w-8 text-end font-heading text-[20px] font-bold tabular-nums',
                    places.get(r.entryId) === 1 && 'text-gold-text dark:text-gold',
                  )}
                >
                  {places.get(r.entryId) ?? '—'}
                </span>
                <Silks silks={x.silks} label={silksLabel(tr, x.silks)} size={28} />
                <span className="grid">
                  <b className="font-semibold">{horse}</b>
                  <span className="text-[13.5px] text-muted-foreground">
                    {x.entry.bib !== null && <>{t('bib', { bib: x.entry.bib })} · </>}
                    {x.entry.rider.name[locale]}
                  </span>
                </span>
                <span className="ms-auto flex">
                  <button
                    type="button"
                    aria-label={t('up', { horse })}
                    title={t('up', { horse })}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    className={icon}
                  >
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('down', { horse })}
                    title={t('down', { horse })}
                    disabled={i === rows.length - 1}
                    onClick={() => move(i, 1)}
                    className={icon}
                  >
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </button>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:grid md:grid-cols-[10rem_11rem_5rem_7rem]">
                <select
                  aria-label={t('outcomeFor', { horse })}
                  value={r.outcome}
                  onChange={(e) => set(r.entryId, { outcome: e.target.value as Outcome })}
                  className={cn(control, 'h-9 w-40 md:w-full')}
                >
                  {OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {tr(`outcomes.${o}`)}
                    </option>
                  ))}
                </select>
                {finished && (
                  <>
                    <select
                      aria-label={t('marginFor', { horse })}
                      value={first ? '' : r.margin}
                      disabled={first}
                      onChange={(e) => set(r.entryId, { margin: e.target.value as Margin | '' })}
                      className={cn(control, 'h-9 w-44 md:w-full')}
                    >
                      <option value="">{first ? t('winner') : t('chooseMargin')}</option>
                      {MARGINS.map((m) => (
                        <option key={m} value={m}>
                          {t(`margins.${m}`)}
                        </option>
                      ))}
                    </select>
                    {!first && r.margin === 'LENGTHS' ? (
                      <select
                        aria-label={t('lengthsFor', { horse })}
                        dir="ltr"
                        value={r.lengths || '1'}
                        onChange={(e) => set(r.entryId, { lengths: e.target.value })}
                        className={cn(control, 'h-9 w-20 md:w-full')}
                      >
                        {LENGTHS.map((l) => (
                          <option key={l} value={String(l)}>
                            {formatLengths(l)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="max-md:hidden" />
                    )}
                    <label htmlFor={`${rid}-time`} className="sr-only">
                      {t('timeFor', { horse })}
                    </label>
                    <input
                      id={`${rid}-time`}
                      value={r.time}
                      inputMode="decimal"
                      dir="ltr"
                      onChange={(e) => set(r.entryId, { time: e.target.value })}
                      className={cn(control, 'h-9 w-28 md:w-full')}
                    />
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="text-[12.5px] text-muted-foreground">{t('hint')}</p>
      <div aria-live="polite" className="text-[14px] font-semibold">
        {status &&
          (status.ok ? (
            <p>{status.text}</p>
          ) : (
            <p role="alert" className="text-live-text">
              {status.text}
            </p>
          ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {t('save')}
        </button>
        {had && (
          <button
            type="button"
            disabled={pending}
            onClick={() => send(null)}
            className="ms-auto text-[13.5px] font-semibold text-muted-foreground hover:text-live-text"
          >
            {t('remove')}
          </button>
        )}
      </div>
    </form>
  );
}
