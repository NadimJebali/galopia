'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { saveRound } from '@/app/[locale]/organiser/actions';
import type { Locale } from '@/i18n/routing';
import type { JumpingClass, JumpingRound, JumpingStanding } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { control, fieldLabel, primaryButton, quietButton } from './styles';
import { useFocusHandOff } from '@/lib/use-focus-hand-off';

type Round = 'round-1' | 'jump-off';
type Outcome = JumpingRound['outcome'];
type Reason = NonNullable<JumpingRound['reason']>;
const OUTCOMES: Outcome[] = ['COMPLETED', 'ELIMINATED', 'RETIRED', 'WITHDRAWN'];
const REASONS: Reason[] = ['FALL', 'SECOND_DISOBEDIENCE', 'TIME_LIMIT', 'WRONG_COURSE', 'OTHER'];

const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
const td = 'border-t px-3 py-2.5 align-top';
const num = 'text-end tabular-nums';

/**
 * Entering a live show-jumping class's rounds: the class in start order with each pair's round 1
 * and jump-off as entered, and beside it the round being entered or corrected. Penalties and
 * places come back from the API, worked out from what was entered.
 */
export function RoundEntry({
  eventId,
  jumping: c,
  live,
}: {
  eventId: string;
  jumping: JumpingClass;
  live: boolean;
}) {
  const t = useTranslations('organiser.jumping');
  const tj = useTranslations('jumping');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<{ entryId: string; round: Round } | null>(null);
  const rows = c.standings.toSorted(
    (a, b) =>
      (a.startOrder ?? Infinity) - (b.startOrder ?? Infinity) ||
      (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity),
  );
  const editing = open && c.standings.find((s) => s.entry.id === open.entryId);
  const handOff = useFocusHandOff(open && `${open.entryId}:${open.round}`);

  const cell = (s: JumpingStanding, round: Round) => {
    const r = round === 'round-1' ? s.round1 : s.jumpOff;
    const label = tj(round === 'round-1' ? 'round1' : 'jumpOff');
    const can = live && (round === 'round-1' || s.qualified);
    return (
      <td className={cn(td, num)}>
        <span className="grid justify-items-end gap-1">
          {r ? (
            r.outcome === 'COMPLETED' && r.penalties !== null ? (
              <span className="font-heading text-[17px] font-bold">
                {r.penalties} · {r.time?.toFixed(2)}
              </span>
            ) : (
              <span className="text-[13.5px] font-semibold">
                {tj(`outcome.${r.outcome}`)}
                {r.reason && <> · {tj(`reason.${r.reason}`)}</>}
              </span>
            )
          ) : (
            round === 'jump-off' &&
            !s.qualified && <span className="text-[13px] text-muted-foreground">—</span>
          )}
          {can && (
            <button
              id={handOff.buttonId(`${s.entry.id}:${round}`)}
              type="button"
              aria-expanded={open?.entryId === s.entry.id && open.round === round}
              aria-label={`${label}: ${s.entry.horse.name[locale]}`}
              onClick={() => setOpen({ entryId: s.entry.id, round })}
              className="text-[13.5px] font-semibold text-link hover:underline"
            >
              {label}
            </button>
          )}
        </span>
      </td>
    );
  };

  return (
    <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="relative min-w-0 overflow-x-auto rounded-[10px] border bg-card">
        <table className="w-full min-w-[520px] border-collapse text-[15px]">
          <caption className="sr-only">{t('roundsTable', { competition: c.class })}</caption>
          <thead>
            <tr>
              <th className={cn(th, num, 'w-14')}>{tj('pos')}</th>
              <th className={cn(th, num, 'w-10')}>#</th>
              <th className={th}>{tj('horseRider')}</th>
              <th className={cn(th, num)}>{tj('round1')}</th>
              <th className={cn(th, num)}>{tj('jumpOff')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.entry.id} className={cn(open?.entryId === s.entry.id && 'bg-selected')}>
                <td className={cn(td, num, 'font-heading text-[18px] font-bold')}>
                  {s.position ?? '—'}
                </td>
                <td className={cn(td, num, 'text-muted-foreground')}>{s.startOrder ?? '—'}</td>
                <td className={td}>
                  <b className="block font-semibold">{s.entry.horse.name[locale]}</b>
                  <span className="text-[13.5px] text-muted-foreground">
                    {s.entry.bib !== null && <>{tj('bib', { bib: s.entry.bib })} · </>}
                    {s.entry.rider.name[locale]}
                  </span>
                </td>
                {cell(s, 'round-1')}
                {cell(s, 'jump-off')}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t px-4 py-2.5 text-[12.5px] text-muted-foreground">
          {t('rules', { s: c.timeAllowedS ?? '—', jo: c.jumpOffTimeAllowedS ?? '—' })}
        </p>
      </div>
      {editing && open && (
        <RoundForm
          key={`${open.entryId}-${open.round}`}
          eventId={eventId}
          jumping={c}
          standing={editing}
          round={open.round}
          headingId={handOff.panelId}
          // A save that finishes after another round was opened leaves that one open.
          close={() =>
            setOpen((now) =>
              now?.entryId === open.entryId && now.round === open.round ? null : now,
            )
          }
        />
      )}
    </div>
  );
}

/** One pair's round, as the organiser enters or corrects it. */
function RoundForm({
  eventId,
  jumping: c,
  standing: s,
  round,
  headingId,
  close,
}: {
  eventId: string;
  jumping: JumpingClass;
  standing: JumpingStanding;
  round: Round;
  /** The heading takes the focus when the form opens. */
  headingId: string;
  close: () => void;
}) {
  const t = useTranslations('organiser.jumping');
  const tj = useTranslations('jumping');
  const locale = useLocale() as Locale;
  const id = useId();
  const saved = round === 'round-1' ? s.round1 : s.jumpOff;
  // A round eliminated for its time was entered as completed: the time limit is worked out.
  const timedOut = saved?.reason === 'TIME_LIMIT' && saved.time !== null;
  const [outcome, setOutcome] = useState<Outcome>(
    timedOut ? 'COMPLETED' : (saved?.outcome ?? 'COMPLETED'),
  );
  const [reason, setReason] = useState<Reason>(saved?.reason ?? 'FALL');
  const [knocked, setKnocked] = useState<string[]>(saved?.knocked ?? []);
  const [refusal, setRefusal] = useState((saved?.disobediences ?? 0) > 0);
  const [time, setTime] = useState(saved?.time != null ? String(saved.time) : '');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fences = c.fences.filter((f) => round === 'round-1' || f.inJumpOff);
  const horse = s.entry.horse.name[locale];
  const title = `${tj(round === 'round-1' ? 'round1' : 'jumpOff')}, ${horse}`;

  const send = (input: Parameters<typeof saveRound>[4]) =>
    startTransition(async () => {
      const failed = await saveRound(eventId, c.competitionId, s.entry.id, round, input);
      if (failed) setError(failed.message ?? t('failed'));
      else close();
    });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (outcome !== 'COMPLETED') {
      return send(
        outcome === 'ELIMINATED' ? { outcome, reason } : ({ outcome } as { outcome: 'RETIRED' }),
      );
    }
    const seconds = Number(time.trim().replace(',', '.'));
    if (!time.trim() || !Number.isFinite(seconds) || seconds <= 0 || seconds > 600) {
      return setError(t('timeNeeded'));
    }
    send({ outcome, knocked, disobediences: refusal ? 1 : 0, time: seconds });
  }

  return (
    <form
      aria-label={title}
      onSubmit={submit}
      noValidate
      className="grid gap-4 rounded-[10px] border bg-card p-[18px] xl:sticky xl:top-20"
    >
      <div>
        <h3 id={headingId} tabIndex={-1} className="text-[20px] font-bold outline-none">
          {title}
        </h3>
        <p className="text-[13.5px] text-muted-foreground">{s.entry.rider.name[locale]}</p>
      </div>

      <fieldset className="grid gap-1.5">
        <legend className={fieldLabel}>{t('outcome')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {OUTCOMES.map((o) => (
            <label key={o} className="inline-flex items-center gap-2 text-[14.5px]">
              <input
                type="radio"
                name={`${id}-outcome`}
                checked={outcome === o}
                onChange={() => setOutcome(o)}
                className="size-4 accent-primary"
              />
              {tj(`outcome.${o}`)}
            </label>
          ))}
        </div>
      </fieldset>

      {outcome === 'COMPLETED' && (
        <>
          <fieldset className="grid gap-1.5">
            <legend className={fieldLabel}>{t('knocked')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {fences.map((f) => {
                const down = knocked.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={down}
                    aria-label={t('fence', { n: f.number })}
                    onClick={() =>
                      setKnocked((all) => (down ? all.filter((k) => k !== f.id) : [...all, f.id]))
                    }
                    className={cn(
                      'grid h-9 min-w-10 place-items-center rounded-[3px] border px-2 font-heading text-[15px] font-bold',
                      down ? 'border-live bg-live text-white' : 'hover:bg-muted',
                    )}
                  >
                    {f.number}
                  </button>
                );
              })}
            </div>
            <small className="text-[12.5px] text-muted-foreground">{t('knockedHint')}</small>
          </fieldset>
          <label className="inline-flex items-center gap-2 text-[14.5px]">
            <input
              type="checkbox"
              checked={refusal}
              onChange={(e) => setRefusal(e.target.checked)}
              className="size-4 accent-primary"
            />
            {t('refusal')}
          </label>
          <div className="grid max-w-48 gap-1.5">
            <label htmlFor={`${id}-time`} className={fieldLabel}>
              {t('time')}
            </label>
            <input
              id={`${id}-time`}
              inputMode="decimal"
              dir="ltr"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={control}
            />
          </div>
        </>
      )}

      {outcome === 'ELIMINATED' && (
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-reason`} className={fieldLabel}>
            {t('reason')}
          </label>
          <select
            id={`${id}-reason`}
            value={reason}
            onChange={(e) => setReason(e.target.value as Reason)}
            className={control}
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {tj(`reason.${r}`)}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[14px] font-semibold text-live-text">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {t('save')}
        </button>
        <button type="button" onClick={close} className={quietButton}>
          {t('cancel')}
        </button>
        {saved && (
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
