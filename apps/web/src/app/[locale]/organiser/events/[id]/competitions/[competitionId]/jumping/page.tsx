import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { RoundEntry } from '@/components/organiser/round-entry';
import { StartOrder } from '@/components/organiser/start-order';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api, apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/jumping'>;

export default function JumpingPage({ params }: Props) {
  const t = useTranslations('organiser.jumping');
  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Jumping params={params} />
      </Suspense>
    </main>
  );
}

async function Jumping({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const visitor = await apiAsVisitor();
  const [{ data: event }, { data: jumping }, t, locale] = await Promise.all([
    visitor.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/competitions/{id}/jumping', { params: { path: { id: competitionId } } }),
    getTranslations('organiser.jumping'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  // Missing, someone else's, or not show jumping.
  if (!event || !competition || !jumping) notFound();
  const status = competition.status;
  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{competition.class}</bdi> · {event.name[locale]}
        </p>
        <p className="flex flex-wrap gap-x-5 pt-1 text-[14px] font-semibold">
          <Link
            href={`/organiser/events/${id}/competitions/${competitionId}/arena`}
            className="text-link hover:underline"
          >
            {t('coursePlan')}
          </Link>
          <Link
            href={{ pathname: `/events/${event.slug}`, query: { tab: 'results' } }}
            className="text-link hover:underline"
          >
            {t('publicPage')}
          </Link>
        </p>
      </header>

      <section className="grid max-w-[640px] gap-3" aria-labelledby="start-order">
        <h2 id="start-order" className="text-[24px] font-bold">
          {t('startOrder')}
        </h2>
        <StartOrder eventId={id} jumping={jumping} editable={status !== 'CLOSED'} />
      </section>

      <section className="grid gap-3" aria-labelledby="rounds">
        <div>
          <h2 id="rounds" className="text-[24px] font-bold">
            {t('rounds')}
          </h2>
          <p className="text-[14px] text-muted-foreground">
            {status === 'LIVE'
              ? t('roundsHint')
              : status === 'SCHEDULED'
                ? t('notStarted')
                : t('closed')}
          </p>
        </div>
        {jumping.fences.length === 0 && status !== 'CLOSED' && (
          <p className="rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-[14px]">
            {t('noCourse')}
          </p>
        )}
        <RoundEntry eventId={id} jumping={jumping} live={status === 'LIVE'} />
      </section>
    </div>
  );
}
