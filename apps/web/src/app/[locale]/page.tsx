import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { Follow } from '@/components/follow/follow';
import { ComingUp } from '@/components/home/coming-up';
import { FollowingPanel } from '@/components/home/following-panel';
import { LatestResults } from '@/components/home/latest-results';
import { LiveRideProvider } from '@/components/home/live-ride';
import { LiveStage } from '@/components/home/live-stage';
import { NextEventStage } from '@/components/home/next-event-stage';
import { ShortTiming } from '@/components/home/short-timing';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api, type ApiEvent, type EventDetail, type Standings } from '@/lib/api/client';
import { getSessionUser } from '@/lib/api/session';
import { addDays, tunisDay } from '@/lib/dates';

/** How far ahead Coming up looks, how far back results go, and how many of each show. */
const COMING_UP_DAYS = 35;
const RESULTS_DAYS = 365;
const RESULTS = 4;
const ALSO_LIVE = 3;

type Ride = { event: EventDetail; competition: EventDetail['competitions'][number] };

export default function HomePage() {
  const t = useTranslations('home');
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-7 pt-5 pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Home />
      </Suspense>
    </main>
  );
}

/**
 * What matters now: the live ride (or else the next event) leads, then the events coming up,
 * the horses a signed-in visitor follows, and the latest results.
 */
async function Home() {
  await connection(); // "today" and what is live are per request
  const today = tunisDay();
  const [locale, t, te, tc, tm, g, user, upcoming, live, finished] = await Promise.all([
    getLocale() as Promise<Locale>,
    getTranslations('home'),
    getTranslations('eventPage'),
    getTranslations('calendar'),
    getTranslations('meta'),
    getTranslations('governorates'),
    getSessionUser(),
    listEvents({
      from: today,
      to: addDays(today, COMING_UP_DAYS),
      status: ['LIVE', 'START_LISTS_OUT', 'ENTRIES_OPEN'],
    }),
    // A ride under way may belong to an event that began days ago.
    listEvents({ from: addDays(today, -7), to: addDays(today, 180), status: ['LIVE'] }),
    listEvents({
      from: addDays(today, -RESULTS_DAYS),
      to: today,
      status: ['FINISHED'],
      order: 'desc',
    }),
  ]);
  const { lead, others } = await liveRides(live);
  const next = upcoming.find((e) => e.status === 'ENTRIES_OPEN' || e.status === 'START_LISTS_OUT');

  const alsoLive = others.length > 0 && (
    <nav
      aria-label={t('alsoLive')}
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px]"
    >
      <span className="font-bold text-live-text">{t('alsoLive')}</span>
      {others.map(({ event, competition }) => (
        <Link
          key={competition.id}
          href={{ pathname: `/events/${event.slug}`, query: { tab: 'live' } }}
          className="font-semibold text-link hover:underline"
        >
          {event.name[locale]} · <bdi>{competition.class}</bdi>
        </Link>
      ))}
    </nav>
  );

  const rest = (
    <>
      <div className="mt-[18px]">
        <ComingUp events={upcoming} />
      </div>
      <div
        className={
          user
            ? 'mt-[18px] grid items-start gap-[18px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'
            : 'mt-[18px]'
        }
      >
        {user && <FollowingPanel />}
        <LatestResults events={finished.slice(0, RESULTS)} wide={!user} />
      </div>
      {[...upcoming, ...finished].some((e) => e.isSample) && (
        <p className="mt-3 text-[13px] text-muted-foreground">{tc('sample')}</p>
      )}
    </>
  );

  if (lead) {
    const { event, competition, standings } = lead;
    return (
      <LiveRideProvider standings={standings} slug={event.slug}>
        <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
          <div className="grid min-w-0 gap-3">
            <LiveStage
              name={event.name[locale]}
              competition={
                competition.distanceKm !== null
                  ? `${competition.class} · ${te('km', { value: competition.distanceKm })}`
                  : competition.class
              }
              where={`${event.venue[locale]}${locale === 'ar' ? '، ' : ', '}${g(event.governorate)}`}
              follow={<Follow kind="event" id={event.id} path="/" />}
            />
            {alsoLive}
          </div>
          <ShortTiming />
        </div>
        {rest}
      </LiveRideProvider>
    );
  }
  return (
    <>
      {next ? (
        <NextEventStage event={next} />
      ) : (
        <div className="pt-5">
          <h1 className="font-heading text-5xl font-extrabold">Galopia</h1>
          <p className="mt-2 text-muted-foreground">{tm('tagline')}</p>
        </div>
      )}
      {alsoLive && <div className="mt-3">{alsoLive}</div>}
      {rest}
    </>
  );
}

type ListQuery = {
  from: string;
  to: string;
  status: ApiEvent['status'][];
  order?: 'asc' | 'desc';
};

/** Events from the calendar; none when the API can't be reached. */
async function listEvents(query: ListQuery): Promise<ApiEvent[]> {
  try {
    const { data } = await api.GET('/events', { params: { query } });
    return data ?? [];
  } catch {
    return [];
  }
}

/**
 * The endurance rides under way: the one to lead with (in the event that began first, its
 * longest ride) with its standings, and a few others to link to.
 */
async function liveRides(events: ApiEvent[]) {
  const details = await Promise.all(
    events.slice(0, 10).map((e) =>
      api
        .GET('/events/{slug}', { params: { path: { slug: e.slug } } })
        .then(({ data }) => data ?? null)
        .catch(() => null),
    ),
  );
  const rides: Ride[] = details.flatMap((event) =>
    (event?.competitions ?? [])
      .filter((c) => c.discipline === 'ENDURANCE' && c.status === 'LIVE')
      .sort((a, b) => (b.distanceKm ?? 0) - (a.distanceKm ?? 0))
      .map((competition) => ({ event: event!, competition })),
  );
  const first = rides[0];
  const standings: Standings | null = first
    ? await api
        .GET('/competitions/{id}/standings', { params: { path: { id: first.competition.id } } })
        .then(({ data }) => data ?? null)
        .catch(() => null)
    : null;
  return {
    lead: first && standings ? { ...first, standings } : null,
    others: rides.slice(first && standings ? 1 : 0, (first && standings ? 1 : 0) + ALSO_LIVE),
  };
}
