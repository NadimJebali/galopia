import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { DisciplineTag, StatusChip } from '@/components/event-labels';
import { Follow } from '@/components/follow/follow';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { ApiEvent } from '@/lib/api/client';
import { formatDate, formatDayFromToday } from '@/lib/dates';
import { cn } from '@/lib/utils';

/** The home page's lead when no ride is live: the next event on the calendar. */
export async function NextEventStage({ event }: { event: ApiEvent }) {
  const [t, g, locale] = await Promise.all([
    getTranslations('home'),
    getTranslations('governorates'),
    getLocale() as Promise<Locale>,
  ]);
  return (
    <section
      aria-label={t('nextEvent')}
      className="grid gap-3 rounded-[10px] border bg-card px-[22px] pt-5 pb-5 max-[900px]:px-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-bold tracking-wide text-ink-soft uppercase">
          {t('nextEvent')}
        </span>
        <DisciplineTag discipline={event.discipline} />
        <StatusChip status={event.status} />
      </div>
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {event.name[locale]}
      </h1>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
        <span>
          <bdi>{event.level[locale]}</bdi>
          {event.detail[locale] && (
            <>
              {' · '}
              <bdi>{event.detail[locale]}</bdi>
            </>
          )}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden="true" className="size-4" />
          <span>
            <bdi>{event.venue[locale]}</bdi>
            {locale === 'ar' ? '، ' : ', '}
            {g(event.governorate)}
          </span>
        </span>
      </p>
      <dl className="grid grid-cols-[auto_auto] justify-start gap-x-10 gap-y-1 border-y py-3 max-sm:grid-cols-1">
        <div>
          <dt className="text-[12.5px] text-muted-foreground">{t('firstStart')}</dt>
          <dd className="flex items-baseline gap-2 font-heading text-[28px] leading-tight font-bold">
            <CalendarDays aria-hidden="true" className="size-5 self-center text-muted-foreground" />
            {formatDate(locale, event.startsAt, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}{' '}
            ·{' '}
            {formatDate(locale, event.startsAt, {
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
            })}
            <span className="text-[16px] font-semibold text-gold-text dark:text-gold">
              {formatDayFromToday(locale, event.startsAt)}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-muted-foreground">{t('entries')}</dt>
          <dd className="font-heading text-[28px] leading-tight font-bold">
            {t('entered', { count: event.entered })}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          href={`/events/${event.slug}`}
          className={cn(buttonVariants(), 'h-10 px-4 text-[14px] font-bold')}
        >
          {t('openEvent')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
        <Follow kind="event" id={event.id} path="/" />
      </div>
    </section>
  );
}
