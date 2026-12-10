import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Standing, Standings } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { formatDuration } from '@/lib/durations';
import { describeReason } from '@/lib/fei';
import { cn } from '@/lib/utils';
import { stableColour } from '@/lib/stable-colours';
import { CourseTrack } from './course-track';
import { HorsePanel } from './horse-panel';

type Gate = Standings['gates'][number];

/** How close a heart rate is to the limit: well under, nearer, or within 4 bpm (DESIGN.md). */
const heartRateTone = (bpm: number, limit: number) =>
  bpm <= limit - 8 ? 'text-recovery' : bpm <= limit - 4 ? 'text-foreground' : 'text-live-text';

const time = (locale: Locale, iso: string) =>
  formatDate(locale, iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/**
 * A competition's live timing table: every horse with its position, the heart rate and recovery
 * at each vet gate, distance, average speed and gap to the leader, as the timing engine gives them.
 */
export function LiveTiming({
  standings: s,
  competition,
  slug,
  selected,
  locale,
  reconnecting = false,
}: {
  standings: Standings;
  competition: string;
  /** The event's address name, for links that select a horse. */
  slug: string;
  /** The entry whose panel is open; the leader's by default. */
  selected?: string;
  locale: Locale;
  /** The live connection dropped and is being made again. */
  reconnecting?: boolean;
}) {
  const t = useTranslations('eventPage');
  if (s.gates.length === 0) return <p className="text-muted-foreground">{t('noCourse')}</p>;
  const closed = s.status === 'CLOSED';
  const vetGates = s.gates.filter((g) => g.kind !== 'CHECKPOINT');
  const shortName = (g: Gate) =>
    g.kind === 'FINISH'
      ? t('finishShort')
      : g.kind === 'CHECKPOINT'
        ? t('cp', { n: s.gates.filter((v) => v.kind === 'CHECKPOINT').indexOf(g) + 1 })
        : t('vg', { n: s.gates.filter((v) => v.kind === 'VET_GATE').indexOf(g) + 1 });
  const gateName = new Map(s.gates.map((g) => [g.id, shortName(g)]));
  const limit = s.heartRateLimit;
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-2.5 align-top';
  const num = 'text-end tabular-nums';

  const note = (r: Standing) => {
    if (r.state === 'ON_HOLD') {
      const last = s.gates.findLast((g) => r.gates.some((p) => p.gateId === g.id && p.arrival));
      const gate = gateName.get(last?.id ?? '') ?? '';
      if (last?.kind === 'FINISH') return t('finalCheckNote');
      return r.holdUntil
        ? t('holdNote', { gate, time: time(locale, r.holdUntil) })
        : t('waitingNote', { gate });
    }
    if (r.state === 'OUT' && r.reason === 'FTQ_FTC') return describeReason(t('ftcNote'), r.reason);
    if (r.state === 'OUT')
      return t('outNote', {
        gate: gateName.get(r.outAtGateId ?? '') ?? '',
        reason: r.reason ? describeReason(t(`reasons.${r.reason}`), r.reason) : '',
      });
    if (r.state === 'FINISHED') return t('finishedNote');
    return null;
  };

  const flag = 'rounded-[3px] px-[7px] py-0.5 text-[12.5px] font-bold whitespace-nowrap';
  const gapCell = (r: Standing) => {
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
  };

  const open =
    s.standings.find((r) => r.entry.id === selected) ?? s.standings.find((r) => r.gates.length > 0);

  return (
    <div className="grid gap-4">
      {s.gates.length > 0 && <CourseTrack standings={s} slug={slug} selected={open?.entry.id} />}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-2">
          {s.status !== 'LIVE' && (
            <p
              className={cn(
                'justify-self-start rounded-sm px-2 py-1 text-[13.5px] font-bold',
                closed ? 'bg-foreground text-background' : 'border text-muted-foreground',
              )}
            >
              {t(closed ? 'finalResults' : 'notLiveYet')}
            </p>
          )}
          <div className="relative overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[640px] border-collapse text-[15px]">
              <caption className="sr-only">{t('liveTable', { competition })}</caption>
              <thead>
                <tr>
                  <th className={cn(th, num, 'w-16')}>{t('pos')}</th>
                  <th className={cn(th, 'w-14')}>{t('bib')}</th>
                  <th className={th}>{t('horseRider')}</th>
                  {vetGates.map((g) => (
                    <th key={g.id} className={cn(th, num, 'whitespace-nowrap')}>
                      {t('gateAt', { gate: shortName(g), km: g.distanceKm })}
                    </th>
                  ))}
                  <th className={cn(th, num)}>{t('kmHeader')}</th>
                  <th className={cn(th, num, 'max-sm:hidden')}>{t('avg')}</th>
                  <th className={cn(th, num)}>{t(closed ? 'rideTime' : 'gap')}</th>
                </tr>
              </thead>
              <tbody>
                {s.standings.map((r) => {
                  const out = r.state === 'OUT';
                  const change = r.positionChange ?? 0;
                  return (
                    <tr
                      key={r.entry.id}
                      className={cn(
                        out && 'text-muted-foreground',
                        r.entry.id === open?.entry.id && 'bg-selected',
                      )}
                    >
                      <td
                        className={cn(
                          td,
                          num,
                          'font-heading text-[18px] font-bold whitespace-nowrap',
                          r.position === 1 && 'text-gold-text dark:text-gold',
                        )}
                      >
                        {r.position ?? '—'}
                        {change !== 0 && (
                          <span
                            className={cn(
                              'ms-1.5 inline-flex items-center gap-0.5 align-[2px] text-[12px]',
                              change > 0 ? 'text-recovery' : 'text-live-text',
                            )}
                          >
                            <span aria-hidden="true">{change > 0 ? '▲' : '▼'}</span>
                            <span aria-hidden="true">{Math.abs(change)}</span>
                            <span className="sr-only">
                              {t(change > 0 ? 'up' : 'down', { n: Math.abs(change) })}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className={td}>
                        <span
                          className="inline-grid h-[22px] min-w-7 place-items-center rounded-[3px] px-1.5 font-heading text-[14px] font-bold text-white"
                          style={{ background: stableColour(r.entry.clubId) }}
                        >
                          {r.entry.bib ?? '—'}
                        </span>
                      </td>
                      <td className={td}>
                        <Link
                          href={{
                            pathname: `/events/${slug}`,
                            query: { tab: 'live', entry: r.entry.id },
                          }}
                          scroll={false}
                          aria-current={r.entry.id === open?.entry.id ? 'true' : undefined}
                          className="block font-semibold hover:underline aria-[current]:underline"
                        >
                          {r.entry.horse.name[locale]}
                        </Link>
                        <span className="text-[13.5px] text-muted-foreground">
                          {r.entry.rider.name[locale]}
                          {note(r) && <> · {note(r)}</>}
                        </span>
                      </td>
                      {vetGates.map((g) => {
                        const p = r.gates.find((x) => x.gateId === g.id);
                        return (
                          <td key={g.id} className={cn(td, num)}>
                            {p?.heartRate != null ? (
                              <>
                                <span
                                  className={cn(
                                    'font-heading text-[17px] font-bold',
                                    !out && heartRateTone(p.heartRate, limit),
                                  )}
                                >
                                  {p.heartRate}
                                </span>
                                {p.recoveryMs !== null && (
                                  <span className="block text-[12.5px] text-muted-foreground">
                                    <span className="sr-only">
                                      {t('recovery', { time: formatDuration(p.recoveryMs) })}
                                    </span>
                                    <span aria-hidden="true">{formatDuration(p.recoveryMs)}</span>
                                  </span>
                                )}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                        );
                      })}
                      <td className={cn(td, num, 'font-heading text-[17px]')}>
                        {r.distanceKm.toFixed(1)}
                      </td>
                      <td className={cn(td, num, 'font-heading text-[17px] max-sm:hidden')}>
                        {r.averageSpeedKmh !== null ? r.averageSpeedKmh.toFixed(1) : '—'}
                      </td>
                      <td className={cn(td, num)}>{gapCell(r)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
              <span>{t('legendRecovery')}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            <p>
              {s.updatedAt
                ? t('updated', {
                    time: formatDate(locale, s.updatedAt, {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hourCycle: 'h23',
                    }),
                  })
                : t(s.status === 'SCHEDULED' ? 'notLiveYet' : 'noRecords')}
            </p>
            <p role="status" className="inline-flex items-center gap-1.5">
              {reconnecting && (
                <>
                  <RefreshCw aria-hidden="true" className="size-3.5 motion-safe:animate-spin" />
                  {t('reconnecting')}
                </>
              )}
            </p>
          </div>
        </div>
        {open && (
          <HorsePanel
            standing={open}
            standings={s}
            gateName={(id) => gateName.get(id) ?? ''}
            locale={locale}
          />
        )}
      </div>
    </div>
  );
}
