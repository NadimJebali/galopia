'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { changeCompetition } from '@/app/[locale]/organiser/actions';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { primaryButton, quietButton } from './styles';
import { useFocusHandOff } from '@/lib/use-focus-hand-off';

type Status = 'SCHEDULED' | 'LIVE' | 'CLOSED';

/**
 * One competition on the day: its state, and the organiser's next step. Starting opens timing
 * at once; closing asks first, since it publishes the final results and can't be undone.
 */
export function CompetitionDay({
  eventId,
  competitionId,
  name,
  status,
  discipline,
}: {
  eventId: string;
  competitionId: string;
  name: string;
  status: Status;
  /**
   * Endurance rides are timed at gates, whose records can be checked and corrected; show-jumping
   * classes have a start order and rounds entered by the organiser.
   */
  discipline: 'ENDURANCE' | 'SHOW_JUMPING' | 'RACING';
}) {
  const t = useTranslations('organiser.day');
  const [confirming, setConfirming] = useState(false);
  const handOff = useFocusHandOff(confirming ? 'close' : null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const change = (to: 'start' | 'close') =>
    startTransition(async () => {
      const failed = await changeCompetition(eventId, competitionId, to);
      setConfirming(false);
      setError(
        failed
          ? failed.error === 'generic'
            ? t('failed')
            : (failed.message ?? t('failed'))
          : null,
      );
    });

  return (
    <li className="grid gap-2 border-t px-4 py-3 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-2.5">
          <b className="font-semibold">
            <bdi>{name}</bdi>
          </b>
          <span
            className={cn(
              'rounded-sm border px-1.5 py-0.5 text-[12.5px] font-bold',
              status === 'LIVE' && 'border-live text-live-text',
              status === 'CLOSED' && 'bg-muted text-muted-foreground',
            )}
          >
            {t(`status.${status}`)}
          </span>
          {discipline === 'SHOW_JUMPING' && (
            <Link
              href={`/organiser/events/${eventId}/competitions/${competitionId}/jumping`}
              aria-label={t('resultsLabel', { name })}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('results')}
            </Link>
          )}
          {discipline === 'RACING' && status !== 'SCHEDULED' && (
            <Link
              href={`/organiser/events/${eventId}/competitions/${competitionId}/race-result`}
              aria-label={t('raceResultLabel', { name })}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('raceResult')}
            </Link>
          )}
          {discipline === 'ENDURANCE' && status !== 'SCHEDULED' && (
            <Link
              href={`/organiser/events/${eventId}/competitions/${competitionId}/records`}
              aria-label={t('recordsLabel', { name })}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('records')}
            </Link>
          )}
        </span>
        {status === 'SCHEDULED' && (
          <button
            type="button"
            disabled={pending}
            onClick={() => change('start')}
            className={primaryButton}
          >
            {t('start')}
          </button>
        )}
        {status === 'LIVE' && !confirming && (
          <button
            id={handOff.buttonId('close')}
            type="button"
            disabled={pending}
            onClick={() => setConfirming(true)}
            className={quietButton}
          >
            {t('close')}
          </button>
        )}
      </div>
      {status === 'SCHEDULED' && (
        <p className="text-[13.5px] text-muted-foreground">{t('startHint')}</p>
      )}
      {status === 'LIVE' && confirming && (
        <div className="grid justify-items-start gap-2 rounded-md bg-muted p-3">
          <p
            id={handOff.panelId}
            tabIndex={-1}
            className="text-[14px] rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t('closeWarning')}
          </p>
          <span className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => change('close')}
              className={primaryButton}
            >
              {t('closeConfirm')}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className={quietButton}
            >
              {t('cancel')}
            </button>
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="text-[13.5px] font-semibold text-live-text">
          {error}
        </p>
      )}
    </li>
  );
}
