import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { RaceResultForm } from '@/components/organiser/race-result-form';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api, apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/race-result'>;

export default function RaceResultPage({ params }: Props) {
  const t = useTranslations('organiser.raceResult');
  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <RaceResultEditor params={params} />
      </Suspense>
    </main>
  );
}

async function RaceResultEditor({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const visitor = await apiAsVisitor();
  const [{ data: event }, { data: race }, t, locale] = await Promise.all([
    visitor.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/competitions/{id}/race', { params: { path: { id: competitionId } } }),
    getTranslations('organiser.raceResult'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  // Missing, someone else's, or not a race.
  if (!event || !competition || !race) notFound();
  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{competition.class}</bdi> · {event.name[locale]}
        </p>
        <p className="flex flex-wrap gap-x-5 pt-1 text-[14px] font-semibold">
          <Link
            href={{ pathname: `/events/${event.slug}`, query: { tab: 'result' } }}
            className="text-link hover:underline"
          >
            {t('publicPage')}
          </Link>
        </p>
      </header>
      {competition.status === 'LIVE' ? (
        <>
          <p className="text-[14px] text-muted-foreground">{t('intro')}</p>
          <RaceResultForm eventId={id} race={race} />
        </>
      ) : (
        <p className="rounded-[10px] border bg-card p-6">
          {t(competition.status === 'CLOSED' ? 'closed' : 'notStarted')}
        </p>
      )}
    </div>
  );
}
