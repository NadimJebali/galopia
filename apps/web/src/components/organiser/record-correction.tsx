'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { correctRecord } from '@/app/[locale]/organiser/actions';
import type { CorrectionInput, GateRecordView } from '@/lib/api/client';
import { formatDate, tunisDay } from '@/lib/dates';
import { describeReason, OUT_REASON_GROUPS, type OutReason } from '@/lib/fei';
import { control, fieldLabel, primaryButton, quietButton } from './styles';
import { useFocusHandOff } from '@/lib/use-focus-hand-off';

const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/**
 * An organiser's correction of one gate record: its time, its heart rate or result, or removing
 * it, with a note on why. Saved as a new record that supersedes this one.
 */
export function RecordCorrection({
  eventId,
  competitionId,
  record,
  label,
}: {
  eventId: string;
  competitionId: string;
  record: GateRecordView;
  /** The button's accessible name: what is corrected, and for which horse. */
  label: string;
}) {
  const t = useTranslations('organiser.records');
  const tg = useTranslations('officials.gatePage');
  const id = useId();
  const shownTime = formatDate('en', record.officialTime, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const [open, setOpen] = useState(false);
  const handOff = useFocusHandOff(open ? 'correct' : null);
  const [time, setTime] = useState(shownTime);
  const [heartRate, setHeartRate] = useState(String(record.heartRate ?? ''));
  const [result, setResult] = useState(record.result ?? 'PASS');
  const [reason, setReason] = useState<OutReason | ''>(record.reason ?? '');
  const [remove, setRemove] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const verdict = record.kind === 'RESULT' || record.kind === 'REINSPECTION';

  const save = () => {
    const correction: CorrectionInput = { note: note.trim() || undefined };
    if (remove) correction.void = true;
    else {
      const typed = TIME.exec(time.trim());
      if (!typed) return setError(tg('typedMissing'));
      const hhmmss = `${typed[1]}:${typed[2]}:${typed[3] ?? '00'}`;
      if (hhmmss !== shownTime) {
        correction.officialTime = new Date(
          `${tunisDay(record.officialTime)}T${hhmmss}+01:00`,
        ).toISOString();
      }
      if (record.kind === 'HEART_RATE') {
        const bpm = Number(heartRate);
        if (!Number.isInteger(bpm) || bpm < 20 || bpm > 250) return setError(tg('hrMissing'));
        correction.heartRate = bpm;
      }
      if (verdict) {
        if (result === 'OUT' && !reason) return setError(t('reasonMissing'));
        correction.result = result;
        if (result === 'OUT' && reason) correction.reason = reason;
      }
    }
    setError(null);
    startTransition(async () => {
      const failed = await correctRecord(eventId, competitionId, record.id, correction);
      if (failed) setError(failed.message ?? t('failed'));
      else setOpen(false);
    });
  };

  if (!open)
    return (
      <button
        id={handOff.buttonId('correct')}
        type="button"
        aria-label={label}
        onClick={() => setOpen(true)}
        className="text-[14px] font-semibold text-link hover:underline"
      >
        {t('correct')}
      </button>
    );
  return (
    <div
      id={handOff.panelId}
      tabIndex={-1}
      role="group"
      aria-label={label}
      className="grid min-w-64 justify-items-start gap-3 rounded-md bg-muted p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <label className="flex items-center gap-2 text-[14px] font-semibold">
        <input type="checkbox" checked={remove} onChange={(e) => setRemove(e.target.checked)} />
        {t('remove')}
      </label>
      {!remove && (
        <>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-time`} className={fieldLabel}>
              {t('timeLabel')}
            </label>
            <input
              id={`${id}-time`}
              inputMode="numeric"
              dir="ltr"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${control} w-32 tabular-nums`}
            />
          </div>
          {record.kind === 'HEART_RATE' && (
            <div className="grid gap-1.5">
              <label htmlFor={`${id}-hr`} className={fieldLabel}>
                {t('heartRate')}
              </label>
              <input
                id={`${id}-hr`}
                type="number"
                inputMode="numeric"
                min={20}
                max={250}
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className={`${control} w-24`}
              />
            </div>
          )}
          {verdict && (
            <div className="grid gap-1.5">
              <label htmlFor={`${id}-result`} className={fieldLabel}>
                {tg('result')}
              </label>
              <select
                id={`${id}-result`}
                value={result}
                onChange={(e) => setResult(e.target.value as 'PASS' | 'OUT')}
                className={control}
              >
                <option value="PASS">{tg('passResult')}</option>
                <option value="OUT">{tg('outButton')}</option>
              </select>
              {result === 'OUT' && (
                <select
                  aria-label={t('reason')}
                  value={reason}
                  onChange={(e) => setReason(e.target.value as OutReason | '')}
                  className={`${control} max-w-[18rem]`}
                >
                  <option value="">{tg('chooseReason')}</option>
                  {Object.entries(OUT_REASON_GROUPS).map(([group, reasons]) => (
                    <optgroup
                      key={group}
                      label={tg(`reasonGroups.${group as keyof typeof OUT_REASON_GROUPS}`)}
                    >
                      {reasons.map((r) => (
                        <option key={r} value={r}>
                          {describeReason(tg(`reasons.${r}`), r)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </div>
          )}
        </>
      )}
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-note`} className={fieldLabel}>
          {t('note')}
        </label>
        <input
          id={`${id}-note`}
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${control} w-64`}
        />
      </div>
      <span className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={save} className={primaryButton}>
          {t('save')}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className={quietButton}
        >
          {t('cancel')}
        </button>
      </span>
      {error && (
        <p role="alert" className="text-[13.5px] font-semibold text-live-text">
          {error}
        </p>
      )}
    </div>
  );
}
