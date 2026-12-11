import { CalendarDays, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DisciplineTag, StatusChip } from '@/components/event-labels';
import { JumpingResults, type JumpingQuery } from '@/components/jumping/jumping-results';
import { LiveStandings } from '@/components/live/live-standings';
import { RaceCard } from '@/components/racing/race-card';
import { RaceResult } from '@/components/racing/race-result';
import { Follow } from '@/components/follow/follow';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api, type EventDetail } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

type Props = PageProps<'/[locale]/events/[slug]'>;
type Competition = EventDetail['competitions'][number];
const TABS = ['programme', 'live', 'results', 'card', 'result', 'course', 'entries'] as const;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function EventPage({ params, searchParams }: Props) {
  const t = useTranslations('eventPage');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Event params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Event({ params, searchParams }: Props) {
  await connection();
  const [{ slug }, query, locale, t, g] = await Promise.all([
    params,
    searchParams,
    getLocale() as Promise<Locale>,
    getTranslations('eventPage'),
    getTranslations('governorates'),
  ]);
  const { data: event } = await api.GET('/events/{slug}', { params: { path: { slug } } });
  if (!event) notFound();
  const endurance = event.competitions.filter((c) => c.discipline === 'ENDURANCE');
  const jumping = event.competitions.filter((c) => c.discipline === 'SHOW_JUMPING');
  const races = event.competitions.filter((c) => c.discipline === 'RACING');
  // Live timing and courses are for endurance rides; show-jumping classes have results and a plan.
  const tabs = TABS.filter(
    (value) =>
      (!['live', 'course'].includes(value) || endurance.length > 0) &&
      (value !== 'results' || jumping.length > 0) &&
      (value !== 'card' || races.length > 0) &&
      // A race's result, once it has been run.
      (value !== 'result' || races.some((c) => c.status !== 'SCHEDULED')),
  );
  const tab = tabs.find((value) => value === query.tab) ?? 'programme';
  const day = (iso: string) =>
    formatDate(locale, iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const startDay = day(event.startsAt);
  const endDay = event.endsAt ? day(event.endsAt) : startDay;

  return (
    <>
      <header className="grid gap-2 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <DisciplineTag discipline={event.discipline} />
          <StatusChip status={event.status} />
        </div>
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {event.name[locale]}
        </h1>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4" />
            {event.venue[locale]} · {g(event.governorate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays aria-hidden="true" className="size-4" />
            {startDay === endDay ? startDay : `${startDay} – ${endDay}`}
          </span>
        </p>
        {event.isSample && (
          <p className="text-[13.5px] text-muted-foreground italic">{t('sample')}</p>
        )}
        {event.description[locale] && <p className="max-w-3xl pt-1">{event.description[locale]}</p>}
        <div className="pt-1">
          <Follow kind="event" id={event.id} path={`/events/${event.slug}`} />
        </div>
      </header>

      <nav
        aria-label={t('tabs')}
        className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-md border bg-card p-1"
      >
        {tabs.map((value) => (
          <Link
            key={value}
            href={{
              pathname: `/events/${slug}`,
              query: value === 'programme' ? {} : { tab: value },
            }}
            aria-current={tab === value ? 'page' : undefined}
            className={cn(
              'grid h-9 place-items-center rounded-[5px] px-4 text-sm font-bold whitespace-nowrap text-muted-foreground hover:text-foreground',
              tab === value && 'bg-foreground text-background hover:text-background',
            )}
          >
            {t(value)}
          </Link>
        ))}
      </nav>

      {tab === 'programme' && <Programme competitions={event.competitions} locale={locale} />}
      {tab === 'live' && (
        <Live competitions={endurance} slug={slug} selected={one(query.entry)} locale={locale} />
      )}
      {tab === 'results' && (
        <Results
          competitions={jumping}
          slug={slug}
          query={{ view: one(query.view), entry: one(query.entry), round: one(query.round) }}
          locale={locale}
        />
      )}
      {(tab === 'card' || tab === 'result') && (
        <Races competitions={races} show={tab} locale={locale} />
      )}
      {tab === 'course' && <Courses competitions={endurance} />}
      {tab === 'entries' && <Entries competitions={event.competitions} locale={locale} />}
    </>
  );
}

async function Programme({
  competitions,
  locale,
}: {
  competitions: Competition[];
  locale: Locale;
}) {
  const t = await getTranslations('eventPage');
  if (competitions.length === 0) return <p className="text-muted-foreground">{t('noProgramme')}</p>;
  return (
    <ul className="grid gap-3">
      {competitions.map((c) => (
        <li
          key={c.id}
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border bg-card px-5 py-4"
        >
          <span className="font-heading text-[22px] font-bold tabular-nums">
            {formatDate(locale, c.startsAt, { hour: '2-digit', minute: '2-digit', hour12: false })}
          </span>
          <DisciplineTag discipline={c.discipline} />
          <span className="font-heading text-[19px] font-bold">
            <bdi>{c.class}</bdi>
            {c.distanceKm !== null && <> · {t('km', { value: c.distanceKm })}</>}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function Courses({ competitions }: { competitions: Competition[] }) {
  const t = await getTranslations('eventPage');
  if (competitions.length === 0) return <p className="text-muted-foreground">{t('noCourses')}</p>;
  return (
    <div className="grid gap-8">
      {competitions.map((c) => (
        <section key={c.id} className="grid gap-3" aria-labelledby={`course-${c.id}`}>
          <CompetitionHeading id={`course-${c.id}`} competition={c} />
          {c.course && c.course.loops.length > 0 ? (
            <CourseTable course={c.course} />
          ) : (
            <p className="text-muted-foreground">{t('noCourse')}</p>
          )}
        </section>
      ))}
    </div>
  );
}

async function CourseTable({ course }: { course: NonNullable<Competition['course']> }) {
  const t = await getTranslations('eventPage');
  const km = (value: number) => t('km', { value });
  const th = 'px-4 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'px-4 py-3 border-t';
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[560px] border-collapse text-[15px]">
        <thead>
          <tr>
            <th className={th}>{t('loop')}</th>
            <th className={cn(th, 'text-end')}>{t('distance')}</th>
            <th className={cn(th, 'text-end')}>{t('fromStart')}</th>
            <th className={th}>{t('checkpoints')}</th>
            <th className={th}>{t('endsAt')}</th>
            <th className={cn(th, 'text-end')}>{t('rest')}</th>
          </tr>
        </thead>
        <tbody>
          {course.loops.map((loop) => {
            const checkpoints = course.gates.filter(
              (g) => g.kind === 'CHECKPOINT' && g.loop === loop.number,
            );
            const last = loop.number === course.loops.length;
            return (
              <tr key={loop.id}>
                <td className={cn(td, 'font-semibold')}>{t('loopN', { n: loop.number })}</td>
                <td className={cn(td, 'text-end tabular-nums')}>{km(loop.distanceKm)}</td>
                <td className={cn(td, 'text-end tabular-nums')}>{km(loop.toKm)}</td>
                <td className={cn(td, 'tabular-nums')}>
                  {checkpoints.length ? checkpoints.map((g) => km(g.distanceKm)).join(' · ') : '—'}
                </td>
                <td className={td}>{last ? t('finish') : t('vetGate', { n: loop.number })}</td>
                <td className={cn(td, 'text-end tabular-nums')}>
                  {last ? '—' : t('minutes', { value: loop.restMinutes })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t px-4 py-3 text-[14px] text-muted-foreground">
        {t('rules', {
          hr: course.rules.heartRateLimit,
          minutes: course.rules.presentationMinutes,
          final: course.rules.finalPresentationMinutes,
        })}
        {course.rules.maxSpeedKmh !== null &&
          ` ${t('maxSpeedRule', { speed: course.rules.maxSpeedKmh })}`}
        {course.rules.timeLimitMinutes !== null &&
          ` ${t('timeLimitRule', { time: hoursMinutes(course.rules.timeLimitMinutes) })}`}
      </p>
    </div>
  );
}

/** Each endurance competition's timing table, rendered as it stands and then kept up to date. */
async function Live({
  competitions,
  slug,
  selected,
  locale,
}: {
  competitions: Competition[];
  slug: string;
  selected?: string;
  locale: Locale;
}) {
  const standings = await Promise.all(
    competitions.map((c) =>
      api
        .GET('/competitions/{id}/standings', { params: { path: { id: c.id } } })
        .then(({ data }) => data ?? null)
        .catch(() => null),
    ),
  );
  const t = await getTranslations('eventPage');
  return (
    <div className="grid gap-8">
      {competitions.map((c, i) => (
        <section key={c.id} className="grid gap-3" aria-labelledby={`live-${c.id}`}>
          <CompetitionHeading id={`live-${c.id}`} competition={c} />
          {standings[i] ? (
            <LiveStandings
              standings={standings[i]}
              slug={slug}
              selected={selected}
              competition={
                c.distanceKm !== null ? `${c.class} · ${t('km', { value: c.distanceKm })}` : c.class
              }
              locale={locale}
            />
          ) : (
            <p className="rounded-[10px] border bg-card p-6">{t('liveUnavailable')}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Each show-jumping class's standings, start order and arena plan. */
async function Results({
  competitions,
  slug,
  query,
  locale,
}: {
  competitions: Competition[];
  slug: string;
  query: JumpingQuery;
  locale: Locale;
}) {
  const classes = await Promise.all(
    competitions.map((c) =>
      api
        .GET('/competitions/{id}/jumping', { params: { path: { id: c.id } } })
        .then(({ data }) => data ?? null)
        .catch(() => null),
    ),
  );
  const t = await getTranslations('jumping');
  return (
    <div className="grid gap-10">
      {competitions.map((c, i) => (
        <section key={c.id} className="grid gap-3" aria-labelledby={`results-${c.id}`}>
          <CompetitionHeading id={`results-${c.id}`} competition={c} />
          {classes[i] ? (
            <JumpingResults jumping={classes[i]} slug={slug} query={query} locale={locale} />
          ) : (
            <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Each race's card, or its result. */
async function Races({
  competitions,
  show,
  locale,
}: {
  competitions: Competition[];
  show: 'card' | 'result';
  locale: Locale;
}) {
  const races = await Promise.all(
    competitions.map((c) =>
      api
        .GET('/competitions/{id}/race', { params: { path: { id: c.id } } })
        .then(({ data }) => data ?? null)
        .catch(() => null),
    ),
  );
  const t = await getTranslations('racing');
  return (
    <div className="grid gap-10">
      {competitions.map((c, i) => (
        <section key={c.id} className="grid gap-3" aria-labelledby={`race-${c.id}`}>
          <CompetitionHeading id={`race-${c.id}`} competition={c} />
          {!races[i] ? (
            <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>
          ) : show === 'card' ? (
            <RaceCard race={races[i]} locale={locale} />
          ) : (
            <RaceResult race={races[i]} locale={locale} />
          )}
        </section>
      ))}
    </div>
  );
}

async function Entries({ competitions, locale }: { competitions: Competition[]; locale: Locale }) {
  const t = await getTranslations('eventPage');
  if (competitions.length === 0) return <p className="text-muted-foreground">{t('noProgramme')}</p>;
  const th = 'px-4 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'px-4 py-3 border-t';
  return (
    <div className="grid gap-8">
      {competitions.map((c) => (
        <section key={c.id} className="grid gap-3" aria-labelledby={`entries-${c.id}`}>
          <CompetitionHeading id={`entries-${c.id}`} competition={c} />
          {c.entries.length === 0 ? (
            <p className="text-muted-foreground">{t('noEntries')}</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[560px] border-collapse text-[15px]">
                <thead>
                  <tr>
                    <th className={cn(th, 'w-20 text-end')}>{t('bib')}</th>
                    <th className={th}>{t('rider')}</th>
                    <th className={th}>{t('horse')}</th>
                    <th className={th}>{t('club')}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.entries.map((entry) => {
                    const withdrawn = entry.status === 'WITHDRAWN';
                    return (
                      <tr key={entry.id} className={cn(withdrawn && 'text-muted-foreground')}>
                        <td
                          className={cn(
                            td,
                            'text-end font-heading text-[17px] font-bold tabular-nums',
                          )}
                        >
                          {entry.bib ?? '—'}
                        </td>
                        <td className={cn(td, 'font-semibold')}>
                          <Link
                            href={`/riders/${entry.rider.id}`}
                            className={cn('hover:underline', withdrawn && 'line-through')}
                          >
                            {entry.rider.name[locale]}
                          </Link>
                          {withdrawn && (
                            <span className="ms-2 rounded-sm border px-1.5 py-0.5 text-[12px] font-bold no-underline">
                              {t('withdrawn')}
                            </span>
                          )}
                        </td>
                        <td className={td}>
                          <Link href={`/horses/${entry.horse.id}`} className="hover:underline">
                            {entry.horse.name[locale]}
                          </Link>
                        </td>
                        <td className={td}>{entry.club ? <bdi>{entry.club[locale]}</bdi> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

/** A competition's class and distance; the class keeps its own direction (CEI 2* in Arabic). */
async function CompetitionHeading({
  id,
  competition: c,
}: {
  id: string;
  competition: Competition;
}) {
  const t = await getTranslations('eventPage');
  return (
    <h2 id={id} className="text-[26px] font-bold">
      <bdi>{c.class}</bdi>
      {c.distanceKm !== null && <> · {t('km', { value: c.distanceKm })}</>}
    </h2>
  );
}

/** 450 minutes as "7:30". */
function hoursMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
