import { useTranslations } from 'next-intl';
import type { Standing } from '@/lib/api/client';
import { formatDuration } from '@/lib/durations';
import { cn } from '@/lib/utils';

/** How close a heart rate is to the limit: well under, nearer, or within 4 bpm (DESIGN.md). */
export const heartRateTone = (bpm: number, limit: number) =>
  bpm <= limit - 8 ? 'text-recovery' : bpm <= limit - 4 ? 'text-foreground' : 'text-live-text';

const flag = 'rounded-[3px] px-[7px] py-0.5 text-[12.5px] font-bold whitespace-nowrap';

/**
 * Where a horse stands against the leader: on hold, out, not started, its ride time once the
 * results are final, "Leader", or how far behind.
 */
export function GapCell({ standing: r, closed }: { standing: Standing; closed: boolean }) {
  const t = useTranslations('eventPage');
  if (r.state === 'ON_HOLD')
    return (
      <span className={cn(flag, 'shadow-[inset_0_0_0_1px] shadow-ink-soft')}>{t('onHold')}</span>
    );
  if (r.state === 'OUT')
    return <span className={cn(flag, 'bg-muted text-muted-foreground')}>{t('out')}</span>;
  if (r.state === 'NOT_STARTED')
    return <span className="text-muted-foreground">{t('notStarted')}</span>;
  if (closed && r.rideTimeMs !== null)
    return (
      <span className="font-heading text-[17px] font-semibold tabular-nums">
        {formatDuration(r.rideTimeMs)}
      </span>
    );
  if (r.position === 1)
    return (
      <span className="font-heading text-[17px] font-semibold whitespace-nowrap">
        {t('leader')}
      </span>
    );
  if (r.gapMs === null) return '—';
  return (
    <bdi dir="ltr" className="font-heading text-[17px] font-semibold">
      +{formatDuration(r.gapMs)}
    </bdi>
  );
}

/** The key to the heart-rate colours; `recovery` adds the note on the times under them. */
export function HeartRateLegend({ limit, recovery = true }: { limit: number; recovery?: boolean }) {
  const t = useTranslations('eventPage');
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t px-4 py-2.5 text-[12.5px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.5 rounded-full bg-recovery" />
        {t('legendOk', { max: limit - 8 })}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.5 rounded-full bg-foreground" />
        {t('legendMid', { from: limit - 7, to: limit - 4 })}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.5 rounded-full bg-live-text" />
        {t('legendHigh', { from: limit - 3, to: limit })}
      </span>
      {recovery && <span>{t('legendRecovery')}</span>}
    </div>
  );
}
