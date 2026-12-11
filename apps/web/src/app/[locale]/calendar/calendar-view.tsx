import { Heart, MapPin, Medal, X } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { DisciplineTag, DISCIPLINE_COLOUR, StatusChip } from '@/components/event-labels';
import { QuerySelect } from '@/components/query-select';
import { Link } from '@/i18n/navigation';
import { api, apiAsVisitor, type ApiEvent, type FollowedEvent } from '@/lib/api/client';
import { getSessionUser } from '@/lib/api/session';
import { addDays, formatDate, tunisDay } from '@/lib/dates';
import { GOVERNORATES } from '@/lib/governorates';
import { cn } from '@/lib/utils';
import { DISCIPLINES, filtersQuery, parseFilters, STATUSES, type Filters } from './filters';
import { MonthGrid } from './month-grid';

type Locale = keyof ApiEvent['name'];

/** How far ahead the upcoming tab looks, and how far back results go. */
const HORIZON_DAYS = 180;
const RESULTS_DAYS = 365;

const UPCOMING_STATUSES: ApiEvent['status'][] = ['LIVE', 'START_LISTS_OUT', 'ENTRIES_OPEN'];

export async function CalendarView({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection(); // "today" and the list are per request
  const [parsed, t, locale, user] = await Promise.all([
    searchParams.then((params) => parseFilters(params, GOVERNORATES)),
    getTranslations('calendar'),
    getLocale() as Promise<Locale>,
    getSessionUser(),
  ]);
  // Following is for signed-in visitors; a shared link to it shows a signed-out one everything.
  const filters =
    parsed.status === 'following' && !user ? { ...parsed, status: undefined } : parsed;
  const following = filters.status === 'following';
  const today = tunisDay();
  const results = filters.tab === 'results';

  const events = await listEvents(following, {
    ...(results
      ? { from: addDays(today, -RESULTS_DAYS), to: today, status: ['FINISHED'], order: 'desc' }
      : {
          from: today,
          to: addDays(today, HORIZON_DAYS),
          status:
            filters.status && filters.status !== 'following'
              ? [STATUSES[filters.status]]
              : UPCOMING_STATUSES,
        }),
    discipline: filters.discipline && DISCIPLINES[filters.discipline],
    governorate: filters.governorate,
  });
  const filtered = Boolean(filters.discipline || filters.governorate || filters.status);

  return (
    <>
      <Tabs filters={filters} />
      <div className="grid items-start gap-[18px] lg:grid-cols-[260px_minmax(0,1fr)]">
        <FilterRail filters={filters} signedIn={user !== null} />
        <div className="min-w-0">
          {events === null ? (
            <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>
          ) : (
            <>
              <p role="status" className="mb-3 text-[13.5px] font-semibold text-muted-foreground">
                {t(results ? 'resultsCount' : 'count', { count: events.length })}
              </p>
              {events.length === 0 ? (
                <Empty filtered={filtered} results={results} filters={filters} />
              ) : results ? (
                <Panel title={t('results')}>
                  {events.map((event) => (
                    <EventRow key={event.id} event={event} locale={locale} />
                  ))}
                </Panel>
              ) : (
                <Months events={events} today={today} locale={locale} />
              )}
              {events.some((e) => e.isSample) && (
                <p className="mt-2 text-[13px] text-muted-foreground">{t('sample')}</p>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

type ListQuery = {
  from: string;
  to: string;
  status: ApiEvent['status'][];
  order?: 'asc' | 'desc';
  discipline?: ApiEvent['discipline'];
  governorate?: string;
};

/** The calendar's events, or those the signed-in visitor follows, with why each is there. */
async function listEvents(
  following: boolean,
  query: ListQuery,
): Promise<(ApiEvent | FollowedEvent)[] | null> {
  try {
    const { data } = following
      ? await (await apiAsVisitor()).GET('/me/calendar', { params: { query } })
      : await api.GET('/events', { params: { query } });
    return data ?? null;
  } catch {
    return null; // API unreachable
  }
}

async function Tabs({ filters }: { filters: Filters }) {
  const t = await getTranslations('calendar');
  const tab = (value: Filters['tab'], label: string) => (
    <Link
      href={{
        pathname: '/calendar',
        query: filtersQuery({ ...filters, tab: value, status: undefined }),
      }}
      aria-current={filters.tab === value ? 'page' : undefined}
      className={cn(
        'grid h-9 place-items-center rounded-[5px] px-4 text-sm font-bold text-muted-foreground hover:text-foreground',
        filters.tab === value && 'bg-foreground text-background hover:text-background',
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label={t('tabs')} className="mb-4 flex w-fit gap-1 rounded-md border bg-card p-1">
      {tab('upcoming', t('tabUpcoming'))}
      {tab('results', t('tabResults'))}
    </nav>
  );
}

async function FilterRail({ filters, signedIn }: { filters: Filters; signedIn: boolean }) {
  const [t, te, g] = await Promise.all([
    getTranslations('calendar'),
    getTranslations('event.discipline'),
    getTranslations('governorates'),
  ]);
  const option = (
    label: React.ReactNode,
    next: Partial<Filters>,
    selected: boolean,
    key: string,
  ) => (
    <Link
      key={key}
      href={{ pathname: '/calendar', query: filtersQuery({ ...filters, ...next }) }}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13.5px] font-semibold text-ink-soft hover:bg-accent',
        selected && 'border-foreground bg-foreground text-background hover:bg-foreground',
      )}
    >
      {label}
    </Link>
  );
  const governorates = GOVERNORATES.map((code) => ({ value: code, label: g(code) })).sort((a, b) =>
    a.label.localeCompare(b.label),
  );

  return (
    <aside
      aria-label={t('filters')}
      className="grid gap-[18px] rounded-[10px] border bg-card px-[18px] py-4 lg:sticky lg:top-20"
    >
      <h2 className="text-xl font-bold">{t('filters')}</h2>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-[13px] font-semibold text-ink-soft">{t('discipline')}</legend>
        <div className="flex flex-wrap gap-2">
          {option(t('all'), { discipline: undefined }, !filters.discipline, 'all')}
          {(Object.keys(DISCIPLINES) as (keyof typeof DISCIPLINES)[]).map((d) =>
            option(
              <>
                <i
                  aria-hidden="true"
                  className={cn(
                    'size-2.5 rotate-45 rounded-[1px]',
                    DISCIPLINE_COLOUR[DISCIPLINES[d]],
                  )}
                />
                {te(DISCIPLINES[d])}
              </>,
              { discipline: d },
              filters.discipline === d,
              d,
            ),
          )}
        </div>
      </fieldset>
      <QuerySelect
        pathname="/calendar"
        query={filtersQuery({ ...filters, governorate: undefined })}
        name="governorate"
        value={filters.governorate}
        label={t('governorate')}
        allLabel={t('allGovernorates')}
        options={governorates}
        icon={<MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
      />
      {filters.tab === 'upcoming' && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-[13px] font-semibold text-ink-soft">{t('status')}</legend>
          <div className="flex flex-wrap gap-2">
            {option(t('all'), { status: undefined }, !filters.status, 'all')}
            {option(t('live'), { status: 'live' }, filters.status === 'live', 'live')}
            {option(
              t('entriesOpen'),
              { status: 'entries-open' },
              filters.status === 'entries-open',
              'entries-open',
            )}
            {signedIn &&
              option(
                <>
                  <Heart aria-hidden="true" className="size-3.5" />
                  {t('following')}
                </>,
                { status: 'following' },
                filters.status === 'following',
                'following',
              )}
          </div>
        </fieldset>
      )}
      <ClearFilters filters={filters} />
    </aside>
  );
}

async function ClearFilters({ filters }: { filters: Filters }) {
  const t = await getTranslations('calendar');
  return (
    <Link
      href={{ pathname: '/calendar', query: filtersQuery({ tab: filters.tab }) }}
      className="inline-flex w-fit items-center gap-1.5 text-[13.5px] font-semibold text-link hover:underline"
    >
      <X aria-hidden="true" className="size-4" />
      {t('clear')}
    </Link>
  );
}

async function Empty({
  filtered,
  results,
  filters,
}: {
  filtered: boolean;
  results: boolean;
  filters: Filters;
}) {
  const t = await getTranslations('calendar');
  if (!filtered)
    return (
      <p className="rounded-[10px] border bg-card p-6">{t(results ? 'noResults' : 'empty')}</p>
    );
  return (
    <div className="grid justify-items-start gap-2 rounded-[10px] border bg-card p-6">
      <p className="font-bold">{t('noMatch')}</p>
      <p className="text-muted-foreground">{t('noMatchHint')}</p>
      <ClearFilters filters={filters} />
    </div>
  );
}

function Panel({
  title,
  children,
  aside,
  id,
}: {
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  id?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      aria-label={id ? undefined : title}
      className="mb-[18px] overflow-hidden rounded-[10px] border bg-card"
    >
      <div className="relative flex items-baseline justify-between gap-3 border-b px-[18px] pt-[22px] pb-3.5">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-2 bg-[url(/guard.svg)] bg-size-[16px_8px] bg-repeat-x"
        />
        <h3 id={id} className="text-[28px] leading-tight font-bold">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

async function Months({
  events,
  today,
  locale,
}: {
  events: (ApiEvent | FollowedEvent)[];
  today: string;
  locale: Locale;
}) {
  const t = await getTranslations('calendar');
  const months = [...new Set(events.map((e) => tunisDay(e.startsAt).slice(0, 7)))];
  return (
    <>
      <h2 className="sr-only">{t('upcoming')}</h2>
      {months.map((month) => {
        const inMonth = events.filter((e) => tunisDay(e.startsAt).startsWith(month));
        return (
          <Panel
            key={month}
            id={`month-${month}`}
            title={formatDate(locale, `${month}-15T12:00:00Z`, { month: 'long', year: 'numeric' })}
            aside={
              <p className="text-[13.5px] text-muted-foreground">
                {t('monthCount', { count: inMonth.length })}
              </p>
            }
          >
            <MonthGrid month={month} events={inMonth} today={today} locale={locale} />
            {inMonth.map((event) => (
              <EventRow key={event.id} event={event} locale={locale} />
            ))}
          </Panel>
        );
      })}
    </>
  );
}

async function EventRow({ event, locale }: { event: ApiEvent | FollowedEvent; locale: Locale }) {
  const [g, t] = await Promise.all([getTranslations('governorates'), getTranslations('calendar')]);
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
          <Link href={`/events/${event.slug}`} className="hover:underline">
            {event.name[locale]}
          </Link>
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
          <span>
            <bdi>{event.venue[locale]}</bdi>
            {locale === 'ar' ? '، ' : ', '}
            {g(event.governorate)} ·{' '}
            {formatDate(locale, event.startsAt, {
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
            })}
          </span>
        </p>
        {'because' in event && <Because because={event.because} locale={locale} />}
      </div>
      <div className="grid justify-items-end gap-1.5 max-sm:col-start-2 max-sm:justify-items-start">
        <StatusChip status={event.status} />
        {event.winner && (
          <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
            <Medal aria-hidden="true" className="size-4 text-gold-text dark:text-gold" />
            {t('winner', { horse: event.winner.horse[locale], rider: event.winner.rider[locale] })}
          </span>
        )}
      </div>
    </article>
  );
}

/** Why an event is on the calendar of what the visitor follows. */
async function Because({ because, locale }: { because: FollowedEvent['because']; locale: Locale }) {
  const t = await getTranslations('calendar');
  const names = [...because.horses, ...because.riders].map((name) => name[locale]);
  return (
    <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold">
      <Heart aria-hidden="true" className="size-3.5 shrink-0 fill-current text-primary" />
      <span>
        {names.length > 0
          ? t('entered', {
              names: new Intl.ListFormat(locale, { type: 'conjunction' }).format(names),
              count: names.length,
            })
          : t('followedEvent')}
      </span>
    </p>
  );
}
