'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useOfflineReady, useOnline } from '@/components/officials/offline-app';
import { primaryButton, quietButton } from '@/components/organiser/styles';
import type { Locale } from '@/i18n/routing';
import type { GateRecordInput, Passage } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { describeReason, OUT_REASON_GROUPS, type OutReason as Reason } from '@/lib/fei';
import { cn } from '@/lib/utils';
import {
  gateKey,
  keep,
  settle,
  sync,
  timeOf,
  useClock,
  useGateStore,
  useLatest,
  withQueued,
  type GateStore,
} from '@/lib/officials/gate-queue';
import { recordAtGate, serverClock } from '../../actions';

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

/** Records for one horse, made now or at a time the official typed. */
type Make = (
  kinds: { kind: Kind; heartRate?: number; result?: 'PASS' | 'OUT'; reason?: Reason }[],
  typed?: string,
) => void;

/**
 * The horses expected at an official's gate, with the next thing to record for each. A tap
 * records it at the official time (this phone's clock, set by the server's), or at a time typed
 * by hand. Records are saved on the phone first and sent when there is a connection, so the gate
 * works with no signal; the table shows them as soon as they are made.
 */
export function GateRecorder({
  live: freshLive,
  heartRateLimit,
  competitionId,
  gateId,
  gateKind,
  rows: freshRows,
  locale,
  renderedAt,
}: {
  /** Records are taken only while the competition is live. */
  live: boolean;
  heartRateLimit: number;
  competitionId: string;
  gateId: string;
  gateKind: GateKind;
  rows: GateRow[];
  locale: Locale;
  /** When the server rendered these rows. */
  renderedAt: string;
}) {
  const t = useTranslations('officials.gatePage');
  const key = gateKey(competitionId, gateId);
  const latest = useLatest(key, { renderedAt, rows: freshRows, live: freshLive });
  const live = latest.live;
  const store = useGateStore(key);
  const clockState = useClock();

  const syncNow = useCallback(
    () => void sync(key, (records) => recordAtGate(competitionId, gateId, records), serverClock),
    [key, competitionId, gateId],
  );
  // Records the server now shows need keeping no longer.
  useEffect(() => settle(key, latest.renderedAt), [key, latest.renderedAt]);
  // Send what is waiting now, every 15 seconds, and as soon as the connection returns.
  useEffect(() => {
    syncNow();
    const timer = setInterval(syncNow, 15_000);
    window.addEventListener('online', syncNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', syncNow);
    };
  }, [syncNow]);

  const rows = latest.rows.map((row) => {
    const mine = store.queue.filter((r) => r.entryId === row.entryId);
    return {
      ...row,
      passage: withQueued(row.passage, gateId, mine),
      notSent: mine.some((r) => r.sentAt === undefined),
      refused: store.refused.find((f) => f.entryId === row.entryId)?.problem,
    };
  });
  const make =
    (entryId: string): Make =>
    (kinds, typed) => {
      const time = timeOf(clockState, typed);
      keep(
        key,
        kinds.map((k) => ({ id: crypto.randomUUID(), entryId, ...time, ...k })),
      );
      syncNow();
    };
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
  /** A time cell, marked when the official typed the time by hand. */
  const timeCell = (p: Passage | null, kind: 'ARRIVAL' | 'PRESENTATION' | 'DEPARTURE') => {
    const iso =
      p?.[
        ({ ARRIVAL: 'arrival', PRESENTATION: 'presentation', DEPARTURE: 'departure' } as const)[
          kind
        ]
      ];
    return (
      <>
        {clock(iso)}
        {iso && p?.handTyped.includes(kind) && (
          <span className="block text-[12.5px] font-semibold whitespace-nowrap text-muted-foreground">
            {t('typedByHand')}
          </span>
        )}
      </>
    );
  };
  return (
    <div className="grid gap-2">
      <SyncStatus
        store={store}
        syncedAt={clockState.syncedAt}
        offsetMs={clockState.offsetMs}
        locale={locale}
      />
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
                    {row.notSent && (
                      <span className="block text-[13px] font-semibold whitespace-nowrap text-gold-text">
                        {t('notSent')}
                      </span>
                    )}
                  </td>
                  <td className={cn(td, 'tabular-nums')}>{timeCell(p, 'ARRIVAL')}</td>
                  {vets && (
                    <td className={cn(td, 'tabular-nums')}>
                      {timeCell(p, 'PRESENTATION')}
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
                    <td className={cn(td, 'tabular-nums')}>{timeCell(p, 'DEPARTURE')}</td>
                  )}
                  <td className={td}>
                    {live && !row.withdrawn && !row.outEarlier && row.outHere === undefined && (
                      <NextStep
                        row={row}
                        heartRateLimit={heartRateLimit}
                        gateKind={gateKind}
                        make={make(row.entryId)}
                        refused={row.refused}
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
  make,
  refused,
}: {
  row: GateRow;
  heartRateLimit: number;
  gateKind: GateKind;
  make: Make;
  /** Why the server refused this horse's last records, if it did. */
  refused?: GateStore['refused'][number]['problem'];
}) {
  const t = useTranslations('officials.gatePage');
  const [heartRate, setHeartRate] = useState('');
  const [reason, setReason] = useState<Reason | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const p = row.passage;
  const bib = row.bib ?? '—';

  /** Records now, or at the typed time; several kinds at once share the same time. */
  const send = (kinds: Parameters<Make>[0]) => {
    const time = typing ? typedTime(typed) : undefined;
    if (time === null) return setError(t('typedMissing'));
    setError(null);
    make(kinds, time);
    setTyping(false);
    setTyped('');
  };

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
        aria-label={t('departedLabel', { bib })}
        onClick={() => send([{ kind: 'DEPARTURE' }])}
        className={primaryButton}
      >
        {t('departedButton')}
      </button>
    );
  }
  const problem = error ?? (refused ? t('rejected', { problem: t(`problems.${refused}`) }) : null);
  return (
    <span className="grid justify-items-start gap-1.5">
      {step}
      {step && (
        <span className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={typing}
            aria-label={t('typeTimeLabel', { bib })}
            onClick={() => setTyping(!typing)}
            className="text-[13px] font-semibold text-link hover:underline"
          >
            {t('typeTime')}
          </button>
          {typing && (
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="hh:mm:ss"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label={t('typedLabel', { bib })}
              className="h-9 w-28 rounded-md border bg-background px-2 text-[15px] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          )}
        </span>
      )}
      {problem && (
        <span role="alert" className="text-[13px] font-semibold text-live-text">
          {problem}
        </span>
      )}
    </span>
  );
}

/** The ticking official clock, and how the phone stands with the server. */
const subscribeTick = (changed: () => void) => {
  const id = setInterval(changed, 1000);
  return () => clearInterval(id);
};
// The current second: the same all through a render, and current whenever anything redraws.
const readTick = () => Math.floor(Date.now() / 1000) * 1000;

/**
 * A time typed as hh:mm[:ss], or as 4 or 6 digits (a phone's number pad has no colon), in
 * hh:mm:ss; null if it isn't a time of day.
 */
function typedTime(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  if (!/^(\d{4}|\d{6})$/.test(digits) || /[^\d:\s]/.test(text)) return null;
  const [h, m, sec = '00'] = digits.match(/\d\d/g)!;
  return Number(h) < 24 && Number(m) < 60 && Number(sec) < 60 ? `${h}:${m}:${sec}` : null;
}

function SyncStatus({
  store,
  syncedAt,
  offsetMs,
  locale,
}: {
  store: GateStore;
  syncedAt: string | null;
  offsetMs: number;
  locale: Locale;
}) {
  const t = useTranslations('officials.sync');
  const online = useOnline();
  const ready = useOfflineReady();
  const now = useSyncExternalStore(subscribeTick, readTick, () => null);
  const time = (ms: number | string) =>
    formatDate(locale, new Date(ms), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  const waiting = store.queue.filter((r) => r.sentAt === undefined).length;
  const parts = [
    !online ? t('offline') : ready ? t('ready') : null,
    t('waiting', { n: waiting }),
    syncedAt ? t('lastSync', { time: time(syncedAt) }) : t('neverSynced'),
  ].filter(Boolean);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-[10px] border bg-card px-4 py-3">
      <p role="timer" aria-label={t('officialTime')} className="text-[14px] text-muted-foreground">
        {t('officialTime')}{' '}
        <b className="font-heading text-[24px] font-bold text-foreground tabular-nums">
          {now === null ? '--:--:--' : time(now + offsetMs)}
        </b>
      </p>
      <p
        role="status"
        className={cn(
          'text-[14px]',
          !online || waiting ? 'font-semibold text-gold-text' : 'text-muted-foreground',
        )}
      >
        {parts.join(' · ')}
      </p>
    </div>
  );
}
