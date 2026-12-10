'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { primaryButton, quietButton } from '@/components/organiser/styles';
import type { Locale } from '@/i18n/routing';
import type { GateRecordInput, Passage } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { describeReason, OUT_REASON_GROUPS, type OutReason as Reason } from '@/lib/fei';
import { cn } from '@/lib/utils';
import { recordAtGate } from '../../actions';

type Kind = GateRecordInput['kind'];
type GateKind = 'CHECKPOINT' | 'VET_GATE' | 'FINISH';

export type GateRow = {
  entryId: string;
  bib: number | null;
  rider: string;
  horse: string;
  withdrawn: boolean;
  /** Out of the ride at a gate before this one: nothing more to record here. */
  outEarlier: boolean;
  /** Put out here by the rules (late, or over the heart-rate limit), with the reason. */
  outHere?: Reason | null;
  passage: Passage | null;
};

/**
 * The horses expected at an official's gate, with the next thing to record for each: a tap
 * records it at this phone's time. Timers and working offline come with the officials' app.
 */
export function GateRecorder({
  live,
  heartRateLimit,
  competitionId,
  gateId,
  gateKind,
  rows,
  locale,
}: {
  /** Records are taken only while the competition is live. */
  live: boolean;
  heartRateLimit: number;
  competitionId: string;
  gateId: string;
  gateKind: GateKind;
  rows: GateRow[];
  locale: Locale;
}) {
  const t = useTranslations('officials.gatePage');
  const vets = gateKind !== 'CHECKPOINT';
  const reasonText = (r: Reason | null | undefined) =>
    r ? describeReason(t(`reasons.${r}`), r) : '';
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-3 align-top';
  const clock = (iso: string | null | undefined) =>
    iso
      ? formatDate(locale, iso, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        })
      : '—';
  return (
    <div className="grid gap-2">
      <div className="relative overflow-x-auto rounded-[10px] border bg-card">
        <table aria-labelledby="expected" className="w-full border-collapse text-[15px]">
          <thead>
            <tr>
              <th className={cn(th, 'text-end')}>{t('bib')}</th>
              <th className={th}>{t('horse')}</th>
              <th className={th}>{t('arrival')}</th>
              {vets && <th className={th}>{t('presented')}</th>}
              {vets && <th className={th}>{t('result')}</th>}
              {gateKind === 'VET_GATE' && <th className={th}>{t('departure')}</th>}
              <th className={th}>
                <span className="sr-only">{t('record')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const p = row.passage;
              return (
                <tr
                  key={row.entryId}
                  className={cn((row.withdrawn || row.outEarlier) && 'text-muted-foreground')}
                >
                  <td
                    className={cn(td, 'text-end font-heading text-[18px] font-bold tabular-nums')}
                  >
                    {row.bib ?? '—'}
                  </td>
                  <td className={td}>
                    <span className={cn('block font-semibold', row.withdrawn && 'line-through')}>
                      {row.horse}
                    </span>
                    <span className="text-[13.5px] text-muted-foreground">
                      {row.rider}
                      {row.withdrawn && <> · {t('withdrawn')}</>}
                      {row.outEarlier && <> · {t('outEarlier')}</>}
                    </span>
                  </td>
                  <td className={cn(td, 'tabular-nums')}>{clock(p?.arrival)}</td>
                  {vets && (
                    <td className={cn(td, 'tabular-nums')}>
                      {clock(p?.presentation)}
                      {p?.heartRate != null && (
                        <span className="block font-heading text-[17px] font-bold">
                          {p.heartRate} bpm
                        </span>
                      )}
                    </td>
                  )}
                  {vets && (
                    <td className={td}>
                      {row.outHere !== undefined
                        ? t('outResult', { reason: reasonText(row.outHere) })
                        : p?.result === 'PASS'
                          ? t('passResult')
                          : p?.result === 'OUT'
                            ? t('outResult', { reason: reasonText(p.reason) })
                            : '—'}
                      {p?.reinspection && row.outHere === undefined && p.result !== 'OUT' && (
                        <span className="mt-1 block text-[13px] font-semibold text-gold-text">
                          {t('reinspection')}
                        </span>
                      )}
                    </td>
                  )}
                  {gateKind === 'VET_GATE' && (
                    <td className={cn(td, 'tabular-nums')}>{clock(p?.departure)}</td>
                  )}
                  <td className={td}>
                    {live && !row.withdrawn && !row.outEarlier && row.outHere === undefined && (
                      <NextStep
                        row={row}
                        heartRateLimit={heartRateLimit}
                        gateKind={gateKind}
                        competitionId={competitionId}
                        gateId={gateId}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-muted-foreground">{t(live ? 'timesNote' : 'notLive')}</p>
    </div>
  );
}

/** What can be recorded next for one horse at this gate. */
function NextStep({
  row,
  heartRateLimit,
  gateKind,
  competitionId,
  gateId,
}: {
  row: GateRow;
  heartRateLimit: number;
  gateKind: GateKind;
  competitionId: string;
  gateId: string;
}) {
  const t = useTranslations('officials.gatePage');
  const [heartRate, setHeartRate] = useState('');
  const [reason, setReason] = useState<Reason | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const p = row.passage;
  const bib = row.bib ?? '—';

  /** Records now, at this phone's time; several kinds at once share the same time. */
  const send = (
    kinds: { kind: Kind; heartRate?: number; result?: 'PASS' | 'OUT'; reason?: Reason }[],
  ) =>
    startTransition(async () => {
      const now = new Date().toISOString();
      const results = await recordAtGate(
        competitionId,
        gateId,
        kinds.map((k) => ({
          id: crypto.randomUUID(),
          entryId: row.entryId,
          officialTime: now,
          deviceTime: now,
          clockOffsetMs: 0,
          handTyped: false,
          ...k,
        })),
      );
      if (results === 'failed') return setError(t('failed'));
      const rejected = results.find((r) => r.status === 'rejected');
      setError(
        rejected?.problem ? t('rejected', { problem: t(`problems.${rejected.problem}`) }) : null,
      );
    });

  // Over the limit at a vet gate with a presentation left: the FEI allows one more, in the time.
  const again =
    gateKind === 'VET_GATE' &&
    !!p?.presentation &&
    !p.result &&
    p.presentations < 2 &&
    p.heartRate !== null &&
    p.heartRate > heartRateLimit;

  /** The vets put a horse out with an FEI reason. */
  const outControls = (
    <span className="flex flex-wrap items-center gap-2">
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value as Reason | '')}
        aria-label={t('reasonLabel', { bib })}
        className="h-10 max-w-[16rem] rounded-md border bg-background px-2 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">{t('chooseReason')}</option>
        {Object.entries(OUT_REASON_GROUPS).map(([group, reasons]) => (
          <optgroup
            key={group}
            label={t(`reasonGroups.${group as keyof typeof OUT_REASON_GROUPS}`)}
          >
            {reasons.map((r) => (
              <option key={r} value={r}>
                {describeReason(t(`reasons.${r}`), r)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <button
        type="button"
        disabled={pending}
        aria-label={t('outLabel', { bib })}
        onClick={() =>
          reason
            ? send([{ kind: 'RESULT', result: 'OUT', reason }])
            : setError(t('rejected', { problem: t('problems.reasonMissing') }))
        }
        className={quietButton}
      >
        {t('outButton')}
      </button>
    </span>
  );

  let step: React.ReactNode = null;
  if (!p?.arrival) {
    step = (
      <button
        type="button"
        disabled={pending}
        aria-label={t('arrivedLabel', { bib })}
        onClick={() => send([{ kind: 'ARRIVAL' }])}
        className={primaryButton}
      >
        {t('arrivedButton')}
      </button>
    );
  } else if (gateKind !== 'CHECKPOINT' && (!p.presentation || again)) {
    step = (
      <span className="grid justify-items-start gap-1.5">
        {again && (
          <span className="text-[13px] font-semibold text-live-text">
            {t('overLimit', { limit: heartRateLimit })}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={20}
            max={250}
            value={heartRate}
            onChange={(e) => setHeartRate(e.target.value)}
            aria-label={t(again ? 'hrAgainLabel' : 'hrLabel', { bib })}
            placeholder="bpm"
            className="h-10 w-20 rounded-md border bg-background px-2 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="button"
            disabled={pending}
            aria-label={t(again ? 'presentedAgainLabel' : 'presentedLabel', { bib })}
            onClick={() => {
              const bpm = Number(heartRate);
              if (!Number.isInteger(bpm) || bpm < 20 || bpm > 250) return setError(t('hrMissing'));
              setHeartRate('');
              send([{ kind: 'PRESENTATION' }, { kind: 'HEART_RATE', heartRate: bpm }]);
            }}
            className={primaryButton}
          >
            {t(again ? 'presentedAgainButton' : 'presentedButton')}
          </button>
        </span>
        {again && outControls}
      </span>
    );
  } else if (gateKind !== 'CHECKPOINT' && !p.result) {
    step = (
      <span className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          aria-label={t('passLabel', { bib })}
          onClick={() => send([{ kind: 'RESULT', result: 'PASS' }])}
          className={primaryButton}
        >
          {t('pass')}
        </button>
        {outControls}
      </span>
    );
  } else if (gateKind === 'VET_GATE' && p.result === 'PASS' && !p.departure) {
    step = (
      <button
        type="button"
        disabled={pending}
        aria-label={t('departedLabel', { bib })}
        onClick={() => send([{ kind: 'DEPARTURE' }])}
        className={primaryButton}
      >
        {t('departedButton')}
      </button>
    );
  }
  return (
    <span className="grid justify-items-start gap-1">
      {step}
      {error && (
        <span role="alert" className="text-[13px] font-semibold text-live-text">
          {error}
        </span>
      )}
    </span>
  );
}
