import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { CompetitionDay } from '@/components/organiser/competition-day';
import { EventForm } from '@/components/organiser/event-form';
import { formOptions } from '@/components/organiser/form-options';
import { Link } from '@/i18n/navigation';
import { apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { saveEvent } from '../../actions';

export default function EditEventPage({ params }: PageProps<'/[locale]/organiser/events/[id]'>) {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <EditEvent params={params} />
      </Suspense>
    </main>
  );
}

async function EditEvent({
  params,
}: {
  params: PageProps<'/[locale]/organiser/events/[id]'>['params'];
}) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id } = await params;
  const api = await apiAsVisitor();
  const [{ data: event }, t, te, options] = await Promise.all([
    api.GET('/organiser/events/{id}', { params: { path: { id } } }),
    getTranslations('organiser'),
    getTranslations('eventPage'),
    formOptions(await getLocale()),
  ]);
  if (!event) notFound(); // missing, or another organiser's
  return (
    <>
      <h1 className="pb-6 text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {t('editTitle')}
      </h1>
      <p className="-mt-3 pb-6">
        <Link
          href={`/organiser/events/${event.id}/history`}
          className="font-semibold text-link hover:underline"
        >
          {t('history.link')}
        </Link>
      </p>
      <section aria-labelledby="on-the-day" className="mb-8 grid gap-3">
        <h2 id="on-the-day" className="text-[26px] font-bold">
          {t('day.title')}
        </h2>
        <ul className="rounded-[10px] border bg-card">
          {event.competitions.map((c) => (
            <CompetitionDay
              key={c.id}
              eventId={event.id}
              competitionId={c.id}
              name={
                c.distanceKm !== null
                  ? `${c.class} · ${te('km', { value: c.distanceKm })}`
                  : c.class
              }
              status={c.status}
              timed={c.discipline === 'ENDURANCE'}
            />
          ))}
        </ul>
      </section>
      <EventForm event={event} {...options} save={saveEvent} />
    </>
  );
}
