'use client';

import { useTranslations } from 'next-intl';
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useOfflineReady, useOnline } from '@/components/officials/offline-app';
import { primaryButton, quietButton } from '@/components/organiser/styles';
import type { Locale } from '@/i18n/routing';
import type { GateRecordInput, Passage } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { formatDuration } from '@/lib/durations';
import { describeReason, OUT_REASON_GROUPS, type OutReason as Reason } from '@/lib/fei';
import { cn } from '@/lib/utils';
import {
  currentRecords,
  gateKey,
  keep,
  settle,
  sync,
  timeOf,
  useClock,
  useGateStore,
  useLatest,
  useStoreRead,
  withQueued,
  type GateStore,
  type OwnRecord,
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
  /** The official's own records of the horse here that count, as the server has them. */
  mine: OwnRecord[];
};

/** A correction of one of the official's records: a new time or heart rate, or removing it. */
type Correct = (
  record: OwnRecord,
  change: { typed?: string; heartRate?: number; void?: true },
) => void;

/** A horse's next deadline at this gate: presenting to the vets, or the end of its rest. */
type Deadline = { kind: 'present' | 'rest'; at: number };
/** How close a presentation deadline is: amber in its last two minutes, red once past. */
type Urgency = 'ok' | 'soon' | 'over';
const SOON_MS = 2 * 60_000;
const urgency = (at: number, now: number): Urgency =>
  now > at ? 'over' : at - now <= SOON_MS ? 'soon' : 'ok';

/** Over the limit at a vet gate with a presentation left: the FEI allows one more, in the time. */
const mayPresentAgain = (p: Passage | null, gateKind: GateKind, heartRateLimit: number) =>
  gateKind === 'VET_GATE' &&
  !!p?.presentation &&
  !p.result &&
  p.presentations < 2 &&
  p.heartRate !== null &&
  p.heartRate > heartRateLimit;

/** Out here, by the rules or by the vets (at the inspection or the re-inspection). */
const outHere = (row: GateRow, p: Passage | null) =>
  row.outHere !== undefined || p?.result === 'OUT' || p?.reinspected === 'OUT';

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
  presentationMinutes,
  restMinutes,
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
  /** Time to present to the vets after arriving at this gate. */
  presentationMinutes: number;
  /** Compulsory rest after this gate, from the presentation. */
  restMinutes: number;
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

  const vets = gateKind !== 'CHECKPOINT';
  /** The next deadline a horse has here, if any. */
  const deadlineOf = (row: GateRow, p: Passage | null): Deadline | null => {
    if (!vets || !p?.arrival || row.withdrawn || row.outEarlier || outHere(row, p)) return null;
    if (!p.presentation || mayPresentAgain(p, gateKind, heartRateLimit)) {
      return { kind: 'present', at: Date.parse(p.arrival) + presentationMinutes * 60_000 };
    }
    if (gateKind === 'VET_GATE' && p.result === 'PASS' && !p.departure) {
      return { kind: 'rest', at: Date.parse(p.presentation) + restMinutes * 60_000 };
    }
    return null;
  };
  // The gate overview: the nearest deadline first, then the rest as they came.
  const rows = latest.rows
    .map((row) => {
      const mine = store.queue.filter((r) => r.entryId === row.entryId);
      const passage = withQueued(row.passage, gateId, mine, gateKind === 'VET_GATE');
      // Out for presenting late, as the server saw it: set aside while the phone knows of no
      // presentation, or of one in time. An arrival typed in afterwards can reach the server
      // before its presentation does.
      const inTimeOrUnknown =
        row.outHere === 'DSQ_LP' &&
        !!passage?.arrival &&
        (!passage.presentation ||
          Date.parse(passage.presentation) <=
            Date.parse(passage.arrival) + presentationMinutes * 60_000);
      const merged = { ...row, outHere: inTimeOrUnknown ? undefined : row.outHere };
      return {
        ...merged,
        passage,
        current: currentRecords(row.mine, mine),
        deadline: deadlineOf(merged, passage),
        notSent: mine.some((r) => r.sentAt === undefined),
        refused: store.refused.find((f) => f.entryId === row.entryId)?.problem,
      };
    })
    .sort((a, b) => (a.deadline?.at ?? Infinity) - (b.deadline?.at ?? Infinity));

  // Timers run on the official clock: this phone's, set by the server's at the last sync.
  const officialNow = useOfficialSecond(clockState.offsetMs);
  // The phone buzzes when a presentation deadline turns amber, and again when it is missed.
  const urgencies = new Map(
    officialNow === null
      ? []
      : rows.flatMap((r) =>
          r.deadline?.kind === 'present' ? [[r.entryId, urgency(r.deadline.at, officialNow)]] : [],
        ),
  );
  const seen = useRef(new Map<string, Urgency>());
  const urgencyKey = [...urgencies].join();
  useEffect(() => {
    for (const [id, u] of urgencies) {
      const was = seen.current.get(id);
      if (was && was !== u && u !== 'ok') navigator.vibrate?.([200, 100, 200]);
    }
    seen.current = urgencies;
    // The map is rebuilt each render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urgencyKey]);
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
  /** Corrections go through the phone like any record, so they work with no signal too. */
  const correct =
    (entryId: string): Correct =>
    (record, change) => {
      const now = timeOf(clockState);
      const time = change.typed
        ? timeOf(clockState, change.typed)
        : { ...now, officialTime: record.officialTime, handTyped: record.handTyped };
      keep(key, [
        {
          id: crypto.randomUUID(),
          entryId,
          kind: record.kind,
          ...time,
          heartRate: change.heartRate ?? record.heartRate,
          result: record.result,
          reason: record.reason,
          supersedes: record.id,
          void: change.void,
        },
      ]);
      syncNow();
    };
  const [correcting, setCorrecting] = useState<string | null>(null);
  const columns = 4 + (vets ? 2 : 0) + (gateKind === 'VET_GATE' ? 1 : 0);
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
              const open = correcting === row.entryId && live && row.current.length > 0;
              return (
                <Fragment key={row.entryId}>
                  <tr className={cn((row.withdrawn || row.outEarlier) && 'text-muted-foreground')}>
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
                      {live && row.deadline && officialNow !== null && (
                        <Countdown
                          deadline={row.deadline}
                          now={officialNow}
                          bib={row.bib}
                          clock={clock}
                        />
                      )}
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
                          : p?.result === 'OUT' || p?.reinspected === 'OUT'
                            ? t('outResult', { reason: reasonText(p.reason) })
                            : p?.result === 'PASS'
                              ? t('passResult')
                              : '—'}
                        {p?.reinspection && !p.reinspected && !outHere(row, p) && (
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
                      {live && !row.withdrawn && !row.outEarlier && !outHere(row, p) && (
                        <NextStep
                          row={row}
                          heartRateLimit={heartRateLimit}
                          gateKind={gateKind}
                          make={make(row.entryId)}
                          refused={row.refused}
                          restEnd={row.deadline?.kind === 'rest' ? row.deadline.at : null}
                          timeAt={(typed) => Date.parse(timeOf(clockState, typed).officialTime)}
                          clock={clock}
                        />
                      )}
                      {live && row.current.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`correct-${row.entryId}`}
                          aria-label={t('correctLabel', { bib: row.bib ?? '—' })}
                          onClick={() => setCorrecting(open ? null : row.entryId)}
                          className="mt-2 block text-[13px] font-semibold text-link hover:underline"
                        >
                          {t('correctButton')}
                        </button>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr id={`correct-${row.entryId}`}>
                      <td colSpan={columns} className="border-t bg-muted px-3 py-3">
                        <Corrections
                          records={row.current}
                          bib={row.bib}
                          correct={correct(row.entryId)}
                          clock={clock}
                          reasonText={reasonText}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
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
  restEnd,
  timeAt,
  clock,
}: {
  row: GateRow;
  heartRateLimit: number;
  gateKind: GateKind;
  make: Make;
  /** Why the server refused this horse's last records, if it did. */
  refused?: GateStore['refused'][number]['problem'];
  /** When the horse's rest here ends: it may not leave before. */
  restEnd: number | null;
  /** The official time now, or of a time typed by hand. */
  timeAt: (typed?: string) => number;
  clock: (iso: string) => string;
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

  const again = mayPresentAgain(p, gateKind, heartRateLimit);

  /** The vets put a horse out with an FEI reason, at the inspection or the re-inspection. */
  const outControls = (kind: 'RESULT' | 'REINSPECTION') => (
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
        aria-label={t(kind === 'RESULT' ? 'outLabel' : 'reinspectOutLabel', { bib })}
        onClick={() =>
          reason
            ? send([{ kind, result: 'OUT', reason }])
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
        {again && outControls('RESULT')}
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
        {outControls('RESULT')}
      </span>
    );
  } else if (gateKind === 'VET_GATE' && p.result === 'PASS' && p.reinspection && !p.reinspected) {
    // A slow recovery: the vets see the horse again before it may leave.
    step = (
      <span className="grid justify-items-start gap-1.5">
        <span className="text-[13px] font-semibold text-gold-text">{t('reinspectBefore')}</span>
        <span className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label={t('reinspectPassLabel', { bib })}
            onClick={() => send([{ kind: 'REINSPECTION', result: 'PASS' }])}
            className={primaryButton}
          >
            {t('reinspectPass')}
          </button>
          {outControls('REINSPECTION')}
        </span>
      </span>
    );
  } else if (gateKind === 'VET_GATE' && p.result === 'PASS' && !p.departure) {
    step = (
      <button
        type="button"
        aria-label={t('departedLabel', { bib })}
        onClick={() => {
          // Leaving before the rest is over is a false start: refused, with the out time.
          const time = typing ? typedTime(typed) : undefined;
          if (time !== null && restEnd !== null && timeAt(time) < restEnd) {
            return setError(t('falseStart', { time: clock(new Date(restEnd).toISOString()) }));
          }
          send([{ kind: 'DEPARTURE' }]);
        }}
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

/**
 * The official's records of one horse here, each with what can be corrected: the time of a
 * time, the value of a heart rate, or removing it. A removed result can then be recorded anew.
 */
function Corrections({
  records,
  bib: number,
  correct,
  clock,
  reasonText,
}: {
  records: OwnRecord[];
  bib: number | null;
  correct: Correct;
  clock: (iso: string) => string;
  reasonText: (r: Reason | null | undefined) => string;
}) {
  const t = useTranslations('officials.gatePage');
  const bib = number ?? '—';
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const field =
    'h-10 rounded-md border bg-background px-2 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring';
  const done = () => {
    setEditing(null);
    setValue('');
    setError(null);
  };
  return (
    // Pinned to the visible width: the gate's table scrolls sideways on a phone.
    <div
      role="group"
      aria-label={t('yourRecords', { bib })}
      className="sticky start-3 grid w-[min(36rem,calc(100vw-5rem))] gap-3"
    >
      <p className="text-[13px] text-muted-foreground">{t('correctionsNote')}</p>
      <ul className="grid gap-3">
        {records.map((r) => {
          const kind = t(`kinds.${r.kind}`);
          const timed = r.kind === 'ARRIVAL' || r.kind === 'PRESENTATION' || r.kind === 'DEPARTURE';
          const shown =
            r.kind === 'HEART_RATE'
              ? `${r.heartRate} bpm`
              : r.kind === 'RESULT' || r.kind === 'REINSPECTION'
                ? r.result === 'OUT'
                  ? t('outResult', { reason: reasonText(r.reason) })
                  : t('passResult')
                : clock(r.officialTime);
          return (
            <li key={r.id} className="grid gap-1.5">
              <span>
                <b className="font-semibold">{kind}</b> ·{' '}
                <span className="tabular-nums">{shown}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {timed && editing !== r.id && (
                  <button
                    type="button"
                    aria-label={t('changeTimeLabel', { kind, bib })}
                    onClick={() => {
                      setEditing(r.id);
                      setValue('');
                      setError(null);
                    }}
                    className={quietButton}
                  >
                    {t('changeTime')}
                  </button>
                )}
                {timed && editing === r.id && (
                  <span className="flex flex-wrap items-center gap-2">
                    <input
                      inputMode="numeric"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      aria-label={t('newTimeLabel', { kind, bib })}
                      placeholder="hh:mm:ss"
                      className={cn(field, 'w-28 tabular-nums')}
                    />
                    <button
                      type="button"
                      aria-label={t('saveTimeLabel', { kind, bib })}
                      onClick={() => {
                        const typed = typedTime(value);
                        if (!typed) return setError(t('typedMissing'));
                        correct(r, { typed });
                        done();
                      }}
                      className={primaryButton}
                    >
                      {t('save')}
                    </button>
                  </span>
                )}
                {r.kind === 'HEART_RATE' && (
                  <span className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={20}
                      max={250}
                      value={editing === r.id ? value : ''}
                      onChange={(e) => {
                        setEditing(r.id);
                        setValue(e.target.value);
                      }}
                      aria-label={t('newHeartRateLabel', { bib })}
                      placeholder="bpm"
                      className={cn(field, 'w-20')}
                    />
                    <button
                      type="button"
                      aria-label={t('saveHeartRateLabel', { bib })}
                      onClick={() => {
                        const bpm = Number(editing === r.id ? value : '');
                        if (!Number.isInteger(bpm) || bpm < 20 || bpm > 250) {
                          return setError(t('hrMissing'));
                        }
                        correct(r, { heartRate: bpm });
                        done();
                      }}
                      className={primaryButton}
                    >
                      {t('save')}
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  aria-label={t('removeLabel', { kind, bib })}
                  onClick={() => {
                    correct(r, { void: true });
                    done();
                  }}
                  className={quietButton}
                >
                  {t('remove')}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-[13.5px] font-semibold text-live-text">
          {error}
        </p>
      )}
    </div>
  );
}

/** The ticking official clock, and how the phone stands with the server. */
const subscribeTick = (changed: () => void) => {
  const id = setInterval(changed, 1000);
  return () => clearInterval(id);
};
/**
 * The official time (this phone's time plus its offset), to the second; null while rendering on
 * the server. The same all through a render, and current whenever anything redraws.
 */
const useOfficialSecond = (offsetMs: number) =>
  useSyncExternalStore(
    subscribeTick,
    () => Math.floor((Date.now() + offsetMs) / 1000) * 1000,
    () => null,
  );

/**
 * A horse's next deadline, counting down on the official clock: the presentation (amber in its
 * last two minutes, red once missed), or the rest, ending in the time the horse can leave.
 */
function Countdown({
  deadline,
  now,
  bib,
  clock,
}: {
  deadline: Deadline;
  now: number;
  bib: number | null;
  clock: (iso: string) => string;
}) {
  const t = useTranslations('officials.gatePage');
  const time = clock(new Date(deadline.at).toISOString());
  const left = formatDuration(Math.max(0, deadline.at - now));
  const u = urgency(deadline.at, now);
  const present = deadline.kind === 'present';
  return (
    <p
      role="timer"
      aria-label={t(present ? 'presentationTimer' : 'restTimer', { bib: bib ?? '—' })}
      className={cn(
        'mt-1.5 whitespace-nowrap tabular-nums',
        present && u === 'soon' && 'text-gold-text',
        present && u === 'over' && 'text-live-text',
        !present && u === 'over' && 'text-recovery',
      )}
    >
      <span className="block font-heading text-[19px] leading-tight font-bold">
        {u === 'over'
          ? present
            ? t('overdue', { late: formatDuration(now - deadline.at) })
            : t('canLeaveNow')
          : t('timeLeft', { left })}
      </span>
      <span className="block text-[13px] font-semibold">
        {present
          ? t(u === 'over' ? 'dueAt' : 'presentBy', { time })
          : t(u === 'over' ? 'outAt' : 'canLeaveAt', { time })}
      </span>
    </p>
  );
}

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
  const now = useOfficialSecond(offsetMs);
  const time = (ms: number | string) =>
    formatDate(locale, new Date(ms), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  const read = useStoreRead();
  const waiting = store.queue.filter((r) => r.sentAt === undefined).length;
  // A line each, kept even while empty: the server can't know the phone's records or whether it
  // is ready to work offline, so the status keeps its height as they become known.
  const lines = [
    !online ? t('offline') : ready ? t('ready') : null,
    // Until the phone's records are read, the queue only looks empty: say nothing of it.
    read ? t('waiting', { n: waiting }) : null,
    syncedAt ? t('lastSync', { time: time(syncedAt) }) : t('neverSynced'),
  ];
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-[10px] border bg-card px-4 py-3">
      <p role="timer" aria-label={t('officialTime')} className="text-[14px] text-muted-foreground">
        {t('officialTime')}{' '}
        <b className="font-heading text-[24px] font-bold text-foreground tabular-nums">
          {now === null ? '--:--:--' : time(now)}
        </b>
      </p>
      <p
        role="status"
        className={cn(
          'text-[14px]',
          !online || waiting ? 'font-semibold text-gold-text' : 'text-muted-foreground',
        )}
      >
        {lines.map((line, i) => (
          // An empty line still has a baseline, which the clock beside it lines up with.
          <span key={i} className="block">
            {line ?? '\u00a0'}
          </span>
        ))}
      </p>
    </div>
  );
}
