import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { HistoryItem } from '@/lib/api/client';
import { formatDuration } from '@/lib/durations';
import { formatRaceTime } from '@/lib/racing';
import { formatDate, hasStarted } from '@/lib/dates';
import { describeReason } from '@/lib/fei';
import { cn } from '@/lib/utils';

export function Breadcrumb({
  href,
  parent,
  current,
}: {
  href: string;
  parent: string;
  current: string;
}) {
  const t = useTranslations('profile');
  return (
    <nav
      aria-label={t('breadcrumb')}
      className="flex gap-2 pt-[22px] text-[14px] text-muted-foreground"
    >
      <Link href={href} className="font-semibold text-link hover:underline">
        {parent}
      </Link>
      <span aria-hidden="true">/</span>
      <bdi aria-current="page">{current}</bdi>
    </nav>
  );
}

/**
 * A rider's initials, from their name in the page's language: the first letters of its first
 * two capitalised (or Arabic) words, without the article "ال". Arabic letters are kept apart so
 * they read as initials rather than joining into a word.
 */
export function Initials({ name, large }: { name: string; large?: boolean }) {
  const letters = name
    .split(/\s+/)
    .filter((w) => /^[\p{Lu}\p{Lo}]/u.test(w))
    .slice(0, 2)
    .map((w) => w.replace(/^ال(?=\p{L}{2})/u, '')[0])
    .join('\u200C');
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-link font-heading font-bold text-background',
        large ? 'size-20 text-[30px]' : 'size-10 text-[15px]',
      )}
    >
      {letters}
    </span>
  );
}

/** One fact of a profile, or "not recorded". */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  const t = useTranslations('profile');
  const empty =
    children === null || children === undefined || children === false || children === '';
  return (
    <div className="grid gap-0.5">
      <dt className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase">{label}</dt>
      <dd className={cn('text-[16px]', empty && 'text-muted-foreground')}>
        {empty ? t('notRecorded') : children}
      </dd>
    </div>
  );
}

/**
 * Competitions a horse or rider was entered in, with the other half of each pair. Results
 * come with live timing; until then a past competition shows none.
 */
export function HistoryTable({
  items,
  partner,
  labelledBy,
  locale,
}: {
  items: HistoryItem[];
  partner: 'rider' | 'horse';
  labelledBy: string;
  locale: Locale;
}) {
  const t = useTranslations('profile');
  const te = useTranslations('eventPage');
  const th = 'px-4 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-4 py-3 align-top';
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table
        aria-labelledby={labelledBy}
        className="w-full min-w-[620px] border-collapse text-[15px]"
      >
        <thead>
          <tr>
            <th className={th}>{t('date')}</th>
            <th className={th}>{t('event')}</th>
            <th className={th}>{t(partner)}</th>
            <th className={cn(th, 'text-end')}>{t('bib')}</th>
            <th className={th}>{t('result')}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const other = item[partner];
            const c = item.competition;
            return (
              <tr key={item.entryId}>
                <td className={cn(td, 'whitespace-nowrap')}>
                  {formatDate(locale, c.startsAt, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td className={td}>
                  <Link
                    href={`/events/${item.event.slug}?tab=entries`}
                    className="font-semibold text-link hover:underline"
                  >
                    {item.event.name[locale]}
                  </Link>
                  <span className="block text-[13.5px] text-muted-foreground">
                    <bdi>{c.class}</bdi>
                    {c.distanceKm !== null && <> · {te('km', { value: c.distanceKm })}</>}
                  </span>
                </td>
                <td className={td}>
                  <Link href={`/${partner}s/${other.id}`} className="text-link hover:underline">
                    {other.name[locale]}
                  </Link>
                </td>
                <td className={cn(td, 'text-end tabular-nums')}>{item.bib ?? '—'}</td>
                <td className={td}>
                  {item.result ? (
                    <Result result={item.result} />
                  ) : item.jumping ? (
                    <JumpingResult result={item.jumping} />
                  ) : item.race ? (
                    <RaceResult result={item.race} />
                  ) : item.status === 'WITHDRAWN' ? (
                    t('withdrawn')
                  ) : hasStarted(c.startsAt) ? (
                    '—'
                  ) : (
                    t('entered')
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** A race's final result: the place with the time, or how the horse didn't finish. */
function RaceResult({ result: r }: { result: NonNullable<HistoryItem['race']> }) {
  const t = useTranslations('profile');
  const tr = useTranslations('racing');
  if (r.outcome !== 'FINISHED' || r.position === null) {
    return <span className="text-muted-foreground">{tr(`outcomes.${r.outcome}`)}</span>;
  }
  return (
    <span>
      <b className="font-heading text-[17px]">{t('place', { position: r.position })}</b>
      {r.time !== null && (
        <span className="block text-[13.5px] text-muted-foreground tabular-nums">
          {formatRaceTime(r.time)}
        </span>
      )}
    </span>
  );
}

/** A final show-jumping result: the placing with the penalties and time that decided it. */
function JumpingResult({ result: r }: { result: NonNullable<HistoryItem['jumping']> }) {
  const t = useTranslations('profile');
  const tj = useTranslations('jumping');
  const score =
    r.outcome === 'COMPLETED' && r.penalties !== null
      ? t('jumpingScore', { penalties: r.penalties, time: r.time?.toFixed(2) ?? '—' })
      : tj(`outcome.${r.outcome}`);
  return (
    <span>
      {r.position !== null && (
        <b className="font-heading text-[17px]">{t('place', { position: r.position })}</b>
      )}
      <span className="block text-[13.5px] text-muted-foreground tabular-nums">
        {r.jumpOff ? t('inJumpOff', { score }) : score}
      </span>
    </span>
  );
}

/** A final endurance result: the placing with ride time and speed, or why the horse was out. */
function Result({ result: r }: { result: NonNullable<HistoryItem['result']> }) {
  const t = useTranslations('profile');
  const te = useTranslations('eventPage');
  if (r.outcome === 'OUT') {
    return (
      <span className="text-muted-foreground">
        {r.reason === 'FTQ_FTC'
          ? describeReason(te('ftcNote'), r.reason)
          : t('outWith', {
              reason: r.reason ? describeReason(te(`reasons.${r.reason}`), r.reason) : '',
            })}
      </span>
    );
  }
  return (
    <span>
      <b className="font-heading text-[17px]">{t('place', { position: r.position ?? 0 })}</b>
      {r.rideTimeMs !== null && (
        <span className="block text-[13.5px] text-muted-foreground tabular-nums">
          {formatDuration(r.rideTimeMs)}
          {r.averageSpeedKmh !== null && (
            <> · {t('speed', { value: r.averageSpeedKmh.toFixed(1) })}</>
          )}
        </span>
      )}
    </span>
  );
}
