import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { EntryAdd } from '@/components/organiser/entry-add';
import { EntryImport } from '@/components/organiser/entry-import';
import { EntryTable } from '@/components/organiser/entry-table';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/entries'>;

export default function EntriesPage({ params }: Props) {
  const t = useTranslations('entries');
  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Entries params={params} />
      </Suspense>
    </main>
  );
}

async function Entries({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const api = await apiAsVisitor();
  const path = { params: { path: { id, competitionId } } };
  const [{ data: event }, { data: entries }, t, te, locale] = await Promise.all([
    api.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/organiser/events/{id}/competitions/{competitionId}/entries', path),
    getTranslations('entries'),
    getTranslations('eventPage'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  if (!event || !entries || !competition) notFound(); // missing, or someone else's
  const section = 'grid gap-4 border-t pt-7';
  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{competition.class}</bdi>
          {competition.distanceKm !== null &&
            ` · ${te('km', { value: competition.distanceKm })}`} · {event.name[locale]} ·{' '}
          {t('count', { count: entries.length })}
        </p>
      </header>
      <EntryTable eventId={id} competitionId={competitionId} entries={entries} locale={locale} />
      <section className={section} aria-labelledby="import-title">
        <h2 id="import-title" className="text-[26px] font-bold">
          {t('import.title')}
        </h2>
        <EntryImport eventId={id} competitionId={competitionId} />
      </section>
      <section className={section} aria-labelledby="add-title">
        <h2 id="add-title" className="text-[26px] font-bold">
          {t('add.title')}
        </h2>
        <EntryAdd eventId={id} competitionId={competitionId} />
      </section>
    </div>
  );
}
