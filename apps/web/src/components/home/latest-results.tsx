import { ArrowRight, Medal } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { DisciplineTag } from '@/components/event-labels';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { ApiEvent } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

const COLUMNS: Record<number, string> = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};

/** The most recent finished events, each with its winner. */
export async function LatestResults({ events, wide }: { events: ApiEvent[]; wide: boolean }) {
  const [t, tc, locale] = await Promise.all([
    getTranslations('home'),
    getTranslations('calendar'),
    getLocale() as Promise<Locale>,
  ]);
  return (
    <section aria-labelledby="home-results" className="min-w-0 rounded-[10px] border bg-card">
      <div className="flex items-center justify-between gap-3.5 border-b px-[18px] py-3.5">
        <h2 id="home-results" className="text-[22px] font-bold">
          {t('latestResults')}
        </h2>
        <Link
          href={{ pathname: '/calendar', query: { tab: 'results' } }}
          className="inline-flex items-center gap-1 text-[14px] font-bold text-link hover:underline"
        >
          {t('allResults')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      </div>
      {events.length === 0 ? (
        <p className="px-[18px] py-8 text-center text-muted-foreground">{t('noResults')}</p>
      ) : (
        // Hairlines between the cards: each card's ring covers the gap beside it.
        <div
          className={cn(
            'grid gap-px overflow-hidden rounded-b-[10px] sm:grid-cols-2',
            // Full width, the cards share it, however few.
            wide && COLUMNS[events.length],
          )}
        >
          {events.map((event) => (
            <Link
              key={event.id}
              href={`/events/${event.slug}`}
              className="grid content-start gap-1 px-[18px] py-3.5 ring-1 ring-border hover:bg-accent"
            >
              <DisciplineTag discipline={event.discipline} />
              <h3 className="font-heading text-[18px] leading-tight font-bold">
                {event.name[locale]}
              </h3>
              <span className="text-[13px] text-muted-foreground">
                <bdi>{event.level[locale]}</bdi> ·{' '}
                {formatDate(locale, event.startsAt, { day: 'numeric', month: 'short' })}
              </span>
              {event.winner && (
                <span className="mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold">
                  <Medal
                    aria-hidden="true"
                    className="size-4 shrink-0 text-gold-text dark:text-gold"
                  />
                  {tc('winner', {
                    horse: event.winner.horse[locale],
                    rider: event.winner.rider[locale],
                  })}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
