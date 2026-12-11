import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { RaceCardForm } from '@/components/organiser/race-card-form';
import type { Locale } from '@/i18n/routing';
import { api, apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { saveRaceCard } from '../../../../../actions';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/race-card'>;

export default function RaceCardPage({ params }: Props) {
  const t = useTranslations('organiser.raceCard');
  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <RaceCardEditor params={params} />
      </Suspense>
    </main>
  );
}

async function RaceCardEditor({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const visitor = await apiAsVisitor();
  const [{ data: event }, { data: race }, t, locale] = await Promise.all([
    visitor.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/competitions/{id}/race', { params: { path: { id: competitionId } } }),
    getTranslations('organiser.raceCard'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  // Missing, someone else's, or not a race.
  if (!event || !competition || !race) notFound();
  return (
    <>
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{t('title')}</h1>
      <p className="pb-6 text-muted-foreground">
        <bdi>{competition.class}</bdi> · {event.name[locale]}
      </p>
      {competition.status === 'CLOSED' ? (
        <p className="rounded-[10px] border bg-card p-6">{t('closed')}</p>
      ) : (
        <RaceCardForm eventId={id} race={race} save={saveRaceCard} />
      )}
    </>
  );
}
