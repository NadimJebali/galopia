import { MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DisciplineTag, DISCIPLINE_COLOUR } from '@/components/event-labels';
import {
  definedQuery,
  FilterOption,
  FilterRail,
  NoMatch,
  SearchForm,
  without,
} from '@/components/filters';
import { QuerySelect } from '@/components/query-select';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api, type HorseSummary } from '@/lib/api/client';
import { byName } from '@/lib/names';
import { GOVERNORATES } from '@/lib/governorates';
import { cn } from '@/lib/utils';
import { DISCIPLINES } from '../calendar/filters';

const AGES = ['4-7', '8-11', '12-plus'] as const;
type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim();

type Filters = {
  q?: string;
  discipline?: keyof typeof DISCIPLINES;
  age?: (typeof AGES)[number];
  governorate?: (typeof GOVERNORATES)[number];
};

/** The list's filters, as readable values in the address; values it does not know are ignored. */
function parseFilters(params: SearchParams): Filters {
  const discipline = one(params.discipline);
  const age = one(params.age);
  const governorate = one(params.governorate);
  return {
    q: one(params.q)?.slice(0, 100) || undefined,
    discipline:
      discipline && Object.hasOwn(DISCIPLINES, discipline)
        ? (discipline as keyof typeof DISCIPLINES)
        : undefined,
    age: AGES.find((a) => a === age),
    governorate: GOVERNORATES.find((g) => g === governorate),
  };
}

export default function HorsesPage({ searchParams }: PageProps<'/[locale]/horses'>) {
  const t = useTranslations('horses');
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-7 pb-12 max-[900px]:px-3.5">
      <div className="pt-[22px] pb-4">
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="mt-1 text-muted-foreground">{t('intro')}</p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Horses searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Horses({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  const filters = parseFilters(await searchParams);
  const query = definedQuery(filters);
  const [t, locale] = await Promise.all([
    getTranslations('horses'),
    getLocale() as Promise<Locale>,
  ]);
  const horses = await api
    .GET('/horses', {
      params: {
        query: {
          ...filters,
          discipline: filters.discipline && DISCIPLINES[filters.discipline],
        },
      },
    })
    .then(({ data }) => data ?? null)
    .catch(() => null);
  const filtered = Object.keys(query).length > 0;

  return (
    <div className="grid items-start gap-[18px] lg:grid-cols-[260px_minmax(0,1fr)]">
      <Filters query={query} locale={locale} />
      <div className="min-w-0">
        {horses === null ? (
          <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>
        ) : (
          <>
            <p role="status" className="mb-3 text-[13.5px] font-semibold text-muted-foreground">
              {t('count', { count: horses.length })}
            </p>
            {horses.length === 0 ? (
              filtered ? (
                <NoMatch
                  title={t('noMatch')}
                  hint={t('noMatchHint')}
                  pathname="/horses"
                  clear={t('clear')}
                />
              ) : (
                <p className="rounded-[10px] border bg-card p-6">{t('empty')}</p>
              )
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
                {byName(horses, locale).map((horse) => (
                  <li key={horse.id}>
                    <HorseCard horse={horse} locale={locale} />
                  </li>
                ))}
              </ul>
            )}
            {horses.some((h) => h.isSample) && (
              <p className="mt-3 text-[13px] text-muted-foreground">{t('sample')}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

async function Filters({ query, locale }: { query: Record<string, string>; locale: Locale }) {
  const [t, te, g] = await Promise.all([
    getTranslations('horses'),
    getTranslations('event.discipline'),
    getTranslations('governorates'),
  ]);
  const governorates = GOVERNORATES.map((code) => ({ value: code, label: g(code) })).sort((a, b) =>
    a.label.localeCompare(b.label, locale),
  );
  return (
    <FilterRail label={t('filters')}>
      <SearchForm
        action={`/${locale}/horses`}
        query={query}
        label={t('name')}
        placeholder={t('namePlaceholder')}
        submit={t('search')}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-[13px] font-semibold text-ink-soft">{t('discipline')}</legend>
        <div className="flex flex-wrap gap-2">
          <FilterOption
            pathname="/horses"
            query={without(query, 'discipline')}
            selected={!query.discipline}
          >
            {t('all')}
          </FilterOption>
          {(Object.keys(DISCIPLINES) as (keyof typeof DISCIPLINES)[]).map((d) => (
            <FilterOption
              key={d}
              pathname="/horses"
              query={{ ...query, discipline: d }}
              selected={query.discipline === d}
            >
              <i
                aria-hidden="true"
                className={cn(
                  'size-2.5 rotate-45 rounded-[1px]',
                  DISCIPLINE_COLOUR[DISCIPLINES[d]],
                )}
              />
              {te(DISCIPLINES[d])}
            </FilterOption>
          ))}
        </div>
      </fieldset>
      <QuerySelect
        pathname="/horses"
        query={without(query, 'age')}
        name="age"
        value={query.age}
        label={t('age')}
        allLabel={t('anyAge')}
        options={AGES.map((a) => ({ value: a, label: t(`ages.${a}`) }))}
      />
      <QuerySelect
        pathname="/horses"
        query={without(query, 'governorate')}
        name="governorate"
        value={query.governorate}
        label={t('governorate')}
        allLabel={t('allGovernorates')}
        options={governorates}
        icon={<MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
      />
    </FilterRail>
  );
}

function HorseCard({ horse, locale }: { horse: HorseSummary; locale: Locale }) {
  const t = useTranslations('horseFacts');
  const tp = useTranslations('profile');
  const g = useTranslations('governorates');
  const details = [
    horse.breed && t(`breed.${horse.breed}`),
    horse.sex && t(`sex.${horse.sex}`),
    horse.age !== null && tp('age', { age: horse.age }),
  ].filter(Boolean);
  return (
    <Link
      href={`/horses/${horse.id}`}
      className="grid h-full gap-2 rounded-[10px] border bg-card p-4 hover:border-foreground/40"
    >
      {horse.discipline && <DisciplineTag discipline={horse.discipline} />}
      <span className="font-heading text-[22px] leading-tight font-bold">{horse.name[locale]}</span>
      {details.length > 0 && (
        <span className="text-[14px] text-muted-foreground">{details.join(' · ')}</span>
      )}
      {(horse.governorate || horse.rider) && (
        <span className="text-[14px] text-muted-foreground">
          {[horse.governorate && g(horse.governorate), horse.rider?.name[locale]]
            .filter(Boolean)
            .join(' · ')}
        </span>
      )}
    </Link>
  );
}
