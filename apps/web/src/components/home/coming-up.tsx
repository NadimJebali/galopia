'use client';

import { CalendarDays } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { DisciplineTag, StatusChip } from '@/components/event-labels';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { ApiEvent } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

const CARDS = 7;
const DISCIPLINES = ['ENDURANCE', 'SHOW_JUMPING', 'RACING'] as const;

/** The next events on the calendar as a strip of cards, filtered by discipline in the page. */
export function ComingUp({ events }: { events: ApiEvent[] }) {
  const t = useTranslations('home');
  const d = useTranslations('event.discipline');
  const [discipline, setDiscipline] = useState<ApiEvent['discipline'] | null>(null);
  const shown = events.filter((e) => !discipline || e.discipline === discipline).slice(0, CARDS);
  const button = (value: ApiEvent['discipline'] | null, label: string) => (
    <button
      key={value ?? 'all'}
      type="button"
      aria-pressed={discipline === value}
      onClick={() => setDiscipline(value)}
      className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[14px] font-semibold hover:bg-accent aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
    >
      {label}
    </button>
  );

  return (
    <section aria-labelledby="home-coming-up" className="rounded-[10px] border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2.5 border-b px-[18px] py-3.5">
        <div>
          <h2 id="home-coming-up" className="text-[22px] font-bold">
            {t('comingUp')}
          </h2>
          <p className="text-[13.5px] text-muted-foreground">{t('comingUpNote')}</p>
        </div>
        <div role="group" aria-label={t('discipline')} className="flex flex-wrap gap-1.5">
          {button(null, t('all'))}
          {DISCIPLINES.map((value) => button(value, d(value)))}
          <Link
            href="/calendar"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[14px] font-semibold hover:bg-accent"
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            {t('calendar')}
          </Link>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="px-[18px] py-8 text-center text-muted-foreground">{t('noneComing')}</p>
      ) : (
        <div className="grid auto-cols-[minmax(190px,1fr)] grid-flow-col snap-x snap-mandatory overflow-x-auto">
          {shown.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  );
}

function EventCard({ event }: { event: ApiEvent }) {
  const t = useTranslations('home');
  const g = useTranslations('governorates');
  const locale = useLocale() as Locale;
  const live = event.status === 'LIVE';
  return (
    <Link
      href={`/events/${event.slug}`}
      className={cn(
        'flex min-h-[170px] snap-start flex-col gap-1.5 border-s px-[18px] pt-4 pb-[18px] first:border-s-0 hover:bg-accent',
        live && 'bg-live/12',
      )}
    >
      <span className="flex items-baseline gap-2">
        <b className="font-heading text-[34px] leading-none font-bold">
          {formatDate(locale, event.startsAt, { day: 'numeric' })}
        </b>
        <span className="text-[13px] font-semibold text-muted-foreground">
          {formatDate(locale, event.startsAt, { weekday: 'short' })}{' '}
          {formatDate(locale, event.startsAt, { month: 'short' })} ·{' '}
          {formatDate(locale, event.startsAt, {
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
          })}
        </span>
      </span>
      <h3 className="font-heading text-[19px] leading-tight font-bold">{event.name[locale]}</h3>
      <span className="text-[13px] text-muted-foreground">
        <bdi>{event.level[locale]}</bdi>
        {event.detail[locale] && (
          <>
            {' · '}
            <bdi>{event.detail[locale]}</bdi>
          </>
        )}
      </span>
      <span className="text-[13px] text-muted-foreground">
        <bdi>{event.venue[locale]}</bdi>
        {locale === 'ar' ? '، ' : ', '}
        {g(event.governorate)}
      </span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 pt-1 text-[13px]">
        <DisciplineTag discipline={event.discipline} />
        {live ? (
          <StatusChip status="LIVE" />
        ) : (
          <span className="text-muted-foreground">{t('entered', { count: event.entered })}</span>
        )}
      </span>
    </Link>
  );
}
