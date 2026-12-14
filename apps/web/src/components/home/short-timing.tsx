'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { GapCell, HeartRateLegend, heartRateTone } from '@/components/live/standing-cells';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { stableColour } from '@/lib/stable-colours';
import { cn } from '@/lib/utils';
import { useLiveRide } from './live-ride';

const ROWS = 8;

/** The top of the live ride's timing, beside the stage: position, horse, km, gate HR and gap. */
export function ShortTiming() {
  const { standings: s, slug } = useLiveRide()!;
  const t = useTranslations('home');
  const te = useTranslations('eventPage');
  const locale = useLocale() as Locale;
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-2 align-top';
  const num = 'text-end tabular-nums';
  const id = 'home-timing';

  return (
    <section
      aria-labelledby={id}
      className="relative min-w-0 overflow-hidden rounded-[10px] border bg-card"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-2 bg-[url(/guard.svg)] bg-size-[16px_8px] bg-repeat-x"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 border-b px-[18px] pt-[22px] pb-3.5">
        <h2 id={id} className="text-[22px] font-bold">
          {t('timing')}
        </h2>
        <Link
          href={{ pathname: `/events/${slug}`, query: { tab: 'live' } }}
          className="inline-flex items-center gap-1 text-[14px] font-bold text-link hover:underline"
        >
          {t('fullTable')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[15px]">
          <caption className="sr-only">{t('topEight')}</caption>
          <thead>
            <tr>
              <th className={cn(th, num, 'w-12')}>{te('pos')}</th>
              <th className={th}>{te('horseRider')}</th>
              <th className={cn(th, num, 'max-sm:hidden')}>{te('kmHeader')}</th>
              <th className={cn(th, num)}>{t('gateHr')}</th>
              <th className={cn(th, num)}>{te('gap')}</th>
            </tr>
          </thead>
          <tbody>
            {s.standings.slice(0, ROWS).map((r) => {
              const out = r.state === 'OUT';
              return (
                <tr key={r.entry.id} className={cn(out && 'text-muted-foreground')}>
                  <td
                    className={cn(
                      td,
                      num,
                      'font-heading text-[18px] font-bold',
                      r.position === 1 && 'text-gold-text dark:text-gold',
                    )}
                  >
                    {r.position ?? '—'}
                  </td>
                  <td className={td}>
                    <Link
                      href={{
                        pathname: `/events/${slug}`,
                        query: { tab: 'live', entry: r.entry.id },
                      }}
                      className="flex items-center gap-2 font-semibold hover:underline"
                    >
                      <span
                        className="inline-grid h-[22px] min-w-7 place-items-center rounded-[3px] px-1.5 font-heading text-[14px] font-bold text-white"
                        style={{ background: stableColour(r.entry.clubId) }}
                      >
                        {r.entry.bib ?? '—'}
                      </span>
                      <span className="min-w-0 truncate">{r.entry.horse.name[locale]}</span>
                    </Link>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {r.entry.rider.name[locale]}
                    </span>
                  </td>
                  <td className={cn(td, num, 'font-heading text-[17px] max-sm:hidden')}>
                    {r.distanceKm.toFixed(1)}
                  </td>
                  <td className={cn(td, num)}>
                    {r.lastHeartRate !== null ? (
                      <span
                        className={cn(
                          'font-heading text-[17px] font-bold',
                          !out && heartRateTone(r.lastHeartRate, s.heartRateLimit),
                        )}
                      >
                        {r.lastHeartRate}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={cn(td, num)}>
                    <GapCell standing={r} closed={s.status === 'CLOSED'} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <HeartRateLegend limit={s.heartRateLimit} recovery={false} />
    </section>
  );
}
