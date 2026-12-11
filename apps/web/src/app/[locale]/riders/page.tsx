import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { definedQuery, FilterRail, NoMatch, SearchForm, without } from '@/components/filters';
import { RiderList } from '@/components/lists/rider-list';
import { QuerySelect } from '@/components/query-select';
import type { Locale } from '@/i18n/routing';
import { api } from '@/lib/api/client';

type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function RidersPage({ searchParams }: PageProps<'/[locale]/riders'>) {
  const t = useTranslations('riders');
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-7 pb-12 max-[900px]:px-3.5">
      <div className="pt-[22px] pb-4">
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="mt-1 text-muted-foreground">{t('intro')}</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Riders searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Riders({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  const params = await searchParams;
  const club = one(params.club);
  const filters = {
    q: one(params.q)?.slice(0, 100) || undefined,
    club: club && UUID.test(club) ? club : undefined,
  };
  const query = definedQuery(filters);
  const locale = (await getLocale()) as Locale;
  const [t, riders, clubs] = await Promise.all([
    getTranslations('riders'),
    api
      .GET('/riders', { params: { query: { ...definedQuery(filters), lang: locale } } })
      .then(({ data }) => data ?? null)
      .catch(() => null),
    api
      .GET('/clubs')
      .then(({ data }) => data ?? [])
      .catch(() => []),
  ]);

  return (
    <div className="grid items-start gap-[18px] lg:grid-cols-[260px_minmax(0,1fr)]">
      <FilterRail label={t('filters')}>
        <SearchForm
          action={`/${locale}/riders`}
          query={query}
          label={t('name')}
          placeholder={t('namePlaceholder')}
          submit={t('search')}
        />
        <QuerySelect
          pathname="/riders"
          query={without(query, 'club')}
          name="club"
          value={filters.club}
          label={t('club')}
          allLabel={t('allClubs')}
          options={clubs.map((c) => ({ value: c.id, label: c.name[locale] }))}
        />
      </FilterRail>
      <div className="min-w-0">
        {riders === null ? (
          <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>
        ) : (
          <>
            <p role="status" className="mb-3 text-[13.5px] font-semibold text-muted-foreground">
              {t('count', { count: riders.total })}
            </p>
            {riders.total === 0 ? (
              Object.keys(query).length > 0 ? (
                <NoMatch
                  title={t('noMatch')}
                  hint={t('noMatchHint')}
                  pathname="/riders"
                  clear={t('clear')}
                />
              ) : (
                <p className="rounded-[10px] border bg-card p-6">{t('empty')}</p>
              )
            ) : (
              <RiderList key={JSON.stringify(query)} first={riders} query={definedQuery(filters)} />
            )}
            {riders.items.some((r) => r.isSample) && (
              <p className="mt-3 text-[13px] text-muted-foreground">{t('sample')}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
