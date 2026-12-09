import { CalendarDays, MapPin, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { primaryButton } from '@/components/organiser/styles';
import { Link } from '@/i18n/navigation';
import { apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import type { Locale } from '@/i18n/routing';

export default function OrganiserPage() {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      {/* Who is asking is only known per request. */}
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <YourEvents />
      </Suspense>
    </main>
  );
}

async function YourEvents() {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const api = await apiAsVisitor();
  const [{ data: events = [] }, t, g, locale] = await Promise.all([
    api.GET('/organiser/events'),
    getTranslations('organiser'),
    getTranslations('governorates'),
    getLocale() as Promise<Locale>,
  ]);
  const day = (date: string) =>
    formatDate(locale, date, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
        <div>
          <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
            {t('title')}
          </h1>
          <p className="mt-1 max-w-xl text-muted-foreground">{t('intro')}</p>
        </div>
        <Link href="/organiser/events/new" className={primaryButton}>
          <Plus aria-hidden="true" className="size-4" />
          {t('newEvent')}
        </Link>
      </div>
      {events.length === 0 ? (
        <div className="grid justify-items-start gap-2 rounded-lg border border-dashed p-6">
          <p className="text-muted-foreground">{t('empty')}</p>
          <Link href="/organiser/events/new" className="font-semibold text-link hover:underline">
            {t('emptyAction')}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-5 py-4"
            >
              <div className="grid gap-1">
                <span className="font-heading text-[20px] font-bold">{event.name[locale]}</span>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays aria-hidden="true" className="size-4" />
                    {event.endDate === event.startDate
                      ? day(event.startDate)
                      : `${day(event.startDate)} – ${day(event.endDate)}`}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin aria-hidden="true" className="size-4" />
                    {g(event.governorate)}
                  </span>
                  <span>{t('competitionCount', { count: event.competitions.length })}</span>
                </span>
              </div>
              <span className="flex gap-4">
                <Link
                  href={`/events/${event.slug}`}
                  className="font-semibold text-link hover:underline"
                >
                  {t('view')}
                  <span className="sr-only"> {event.name[locale]}</span>
                </Link>
                <Link
                  href={`/organiser/events/${event.id}`}
                  className="font-semibold text-link hover:underline"
                >
                  {t('edit')}
                  <span className="sr-only"> {event.name[locale]}</span>
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
