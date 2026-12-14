'use client';

import { ArrowRight, RefreshCw } from 'lucide-react';
import { useLocale, useNow, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { StatusChip } from '@/components/event-labels';
import { CourseTrack } from '@/components/live/course-track';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { formatAgo, formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { useLiveRide } from './live-ride';
import { TunisClock } from './tunis-clock';

/**
 * The home page's lead when a ride is live: the event, four figures on the race, the carpet
 * track with its leader, and the way to the full live timing. It follows the ride as it changes.
 */
export function LiveStage({
  name,
  competition,
  where,
  follow,
}: {
  name: string;
  /** The ride's class and distance. */
  competition: string;
  /** Venue and governorate. */
  where: string;
  /** The Follow event button. */
  follow: ReactNode;
}) {
  const { standings: s, reconnecting, slug } = useLiveRide()!;
  const t = useTranslations('home');
  const te = useTranslations('eventPage');
  const locale = useLocale() as Locale;
  const now = useNow({ updateInterval: 15_000 });

  const leader = s.standings.find((r) => r.position === 1);
  const count = (state: (typeof s.standings)[number]['state']) =>
    s.standings.filter((r) => r.state === state).length;
  const vetGates = s.gates.filter((g) => g.kind === 'VET_GATE');
  const ahead = s.gates.find(
    (g) => g.kind !== 'CHECKPOINT' && g.distanceKm > (leader?.distanceKm ?? 0),
  );
  const gate =
    ahead &&
    `${ahead.kind === 'FINISH' ? te('finishShort') : te('vg', { n: vetGates.indexOf(ahead) + 1 })} · ${te('km', { value: ahead.distanceKm })}`;
  const figure =
    'border-s px-4 py-2.5 first:border-s-0 first:ps-0 max-md:[&:nth-child(3)]:border-s-0 max-md:[&:nth-child(3)]:ps-0';
  const value = 'font-heading text-[28px] leading-tight font-bold';

  return (
    <section
      aria-label={t('liveNow')}
      className="min-w-0 rounded-[10px] border bg-card px-[22px] pt-5 pb-4 max-[900px]:px-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="min-w-0">
          <StatusChip status="LIVE" />
          <h1 className="mt-2.5 mb-1 text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
            {name}
          </h1>
          <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-muted-foreground">
            <span>
              <bdi>{competition}</bdi>
            </span>
            <span>{where}</span>
            <span>
              {t('start', {
                time: formatDate(locale, s.startsAt, {
                  hour: '2-digit',
                  minute: '2-digit',
                  hourCycle: 'h23',
                }),
              })}
            </span>
          </p>
        </div>
        <TunisClock />
      </div>

      <dl className="mt-[18px] mb-1.5 grid grid-cols-4 border-y max-md:grid-cols-2">
        <div className={figure}>
          <dt className="text-[12.5px] text-muted-foreground">{t('leader')}</dt>
          <dd className={cn(value, 'truncate text-gold-text dark:text-gold')}>
            {leader ? (
              <>
                <bdi dir="ltr">#{leader.entry.bib ?? '—'}</bdi> {leader.entry.horse.name[locale]}
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className={figure}>
          <dt className="text-[12.5px] text-muted-foreground">{t('leaderAverage')}</dt>
          <dd className={value}>
            {leader?.averageSpeedKmh != null
              ? t('kmh', { value: leader.averageSpeedKmh.toFixed(1) })
              : '—'}
          </dd>
        </div>
        <div className={figure}>
          <dt className="text-[12.5px] text-muted-foreground">{t('field')}</dt>
          <dd className={value}>
            {count('RIDING')} · {count('ON_HOLD')} ·{' '}
            <span className="text-live-text">{count('OUT')}</span>
          </dd>
        </div>
        <div className={figure}>
          <dt className="text-[12.5px] text-muted-foreground">{t('nextGate')}</dt>
          <dd className={value}>{gate ?? '—'}</dd>
        </div>
      </dl>

      {s.gates.length > 0 && (
        <CourseTrack standings={s} slug={slug} className="border-0 bg-transparent px-0" />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <Link
          href={{ pathname: `/events/${slug}`, query: { tab: 'live' } }}
          className={cn(buttonVariants(), 'h-10 px-4 text-[14px] font-bold')}
        >
          {t('openLive')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
        {follow}
        <p className="ms-auto inline-flex items-center gap-1.5 text-[13.5px] text-muted-foreground">
          {reconnecting && (
            <>
              <RefreshCw aria-hidden="true" className="size-3.5 motion-safe:animate-spin" />
              {te('reconnecting')}
            </>
          )}
          {!reconnecting && (
            <span suppressHydrationWarning>
              {s.updatedAt
                ? t('updated', { ago: formatAgo(locale, s.updatedAt, now) })
                : t('noRecords')}
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
