import { MapPin } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { DisciplineTag, StatusChip } from '@/components/event-labels';
import { api, type ApiEvent } from '@/lib/api/client';
import { addDays, formatDate, tunisDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { MonthGrid } from './month-grid';

type Locale = keyof ApiEvent['name'];

/** How far ahead the calendar looks. */
const HORIZON_DAYS = 180;

export async function UpcomingEvents() {
  await connection(); // "today" and the list are per request
  const [t, locale] = await Promise.all([
    getTranslations('calendar'),
    getLocale() as Promise<Locale>,
  ]);
  const today = tunisDay();

  const events = await listEvents(today, addDays(today, HORIZON_DAYS));
  if (!events) return <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>;

  const upcoming = events.filter((e) => e.status !== 'FINISHED');
  if (!upcoming.length) return <p className="rounded-[10px] border bg-card p-6">{t('empty')}</p>;

  const months = [...new Set(upcoming.map((e) => tunisDay(e.startsAt).slice(0, 7)))];
  return (
    <>
      <h2 className="sr-only">{t('upcoming')}</h2>
      {months.map((month) => {
        const inMonth = upcoming.filter((e) => tunisDay(e.startsAt).startsWith(month));
        return (
          <section
            key={month}
            aria-labelledby={`month-${month}`}
            className="mb-[18px] overflow-hidden rounded-[10px] border bg-card"
          >
            <div className="relative flex items-baseline justify-between gap-3 border-b px-[18px] pt-[22px] pb-3.5">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-2 bg-[url(/guard.svg)] bg-size-[16px_8px] bg-repeat-x"
              />
              <h3 id={`month-${month}`} className="text-[28px] leading-tight font-bold">
                {formatDate(locale, `${month}-15T12:00:00Z`, { month: 'long', year: 'numeric' })}
              </h3>
              <p className="text-[13.5px] text-muted-foreground">
                {t('monthCount', { count: inMonth.length })}
              </p>
            </div>
            <MonthGrid month={month} events={inMonth} today={today} locale={locale} />
            {inMonth.map((event) => (
              <EventRow key={event.id} event={event} locale={locale} />
            ))}
          </section>
        );
      })}
      {upcoming.some((e) => e.isSample) && (
        <p className="mt-2 text-[13px] text-muted-foreground">{t('sample')}</p>
      )}
    </>
  );
}

async function listEvents(from: string, to: string): Promise<ApiEvent[] | null> {
  try {
    const { data } = await api.GET('/events', { params: { query: { from, to } } });
    return data ?? null;
  } catch {
    return null; // API unreachable
  }
}

async function EventRow({ event, locale }: { event: ApiEvent; locale: Locale }) {
  const g = await getTranslations('governorates');
  const live = event.status === 'LIVE';
  return (
    <article
      className={cn(
        'grid grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-4 border-t px-[18px] py-3.5 first-of-type:border-t-0 max-sm:grid-cols-[60px_minmax(0,1fr)]',
        live && 'bg-live/12',
      )}
    >
      <div className="border-e pe-3.5 text-center">
        <b className="block font-heading text-[32px] leading-none font-bold">
          {formatDate(locale, event.startsAt, { day: 'numeric' })}
        </b>
        <span className="text-[12.5px] font-semibold text-muted-foreground">
          {formatDate(locale, event.startsAt, { weekday: 'short' })}{' '}
          {formatDate(locale, event.startsAt, { month: 'short' })}
        </span>
      </div>
      <div className="min-w-0">
        <DisciplineTag discipline={event.discipline} />
        <h4 className="mt-1 mb-0.5 font-heading text-xl leading-tight font-bold">
          {event.name[locale]}
        </h4>
        <p className="text-[13.5px] text-muted-foreground">
          {/* bdi keeps mixed text such as "CEI 2*" in order inside Arabic lines */}
          <bdi>{event.level[locale]}</bdi>
          {event.detail[locale] && (
            <>
              {' · '}
              <bdi>{event.detail[locale]}</bdi>
            </>
          )}
        </p>
        <p className="flex items-center gap-1 text-[13.5px] text-muted-foreground">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <bdi>{event.venue[locale]}</bdi>
          {locale === 'ar' ? '، ' : ', '}
          {g(event.governorate)} ·{' '}
          {formatDate(locale, event.startsAt, {
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
          })}
        </p>
      </div>
      <div className="justify-self-end max-sm:col-start-2 max-sm:justify-self-start">
        <StatusChip status={event.status} />
      </div>
    </article>
  );
}
