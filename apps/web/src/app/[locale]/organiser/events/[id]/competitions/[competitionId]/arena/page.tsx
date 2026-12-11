import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { ArenaForm } from '@/components/organiser/arena-form';
import type { Locale } from '@/i18n/routing';
import { api, apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { saveArena } from '../../../../../actions';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/arena'>;

export default function ArenaPage({ params }: Props) {
  const t = useTranslations('organiser.arena');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <ArenaEditor params={params} />
      </Suspense>
    </main>
  );
}

async function ArenaEditor({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const visitor = await apiAsVisitor();
  const [{ data: event }, { data: jumping }, t, locale] = await Promise.all([
    visitor.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/competitions/{id}/jumping', { params: { path: { id: competitionId } } }),
    getTranslations('organiser.arena'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  // Missing, someone else's, or not show jumping.
  if (!event || !competition || !jumping) notFound();
  return (
    <>
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{t('title')}</h1>
      <p className="pb-6 text-muted-foreground">
        <bdi>{competition.class}</bdi> · {event.name[locale]}
      </p>
      {competition.status === 'CLOSED' ? (
        <p className="rounded-[10px] border bg-card p-6">{t('closed')}</p>
      ) : (
        <ArenaForm eventId={id} jumping={jumping} save={saveArena} />
      )}
    </>
  );
}
