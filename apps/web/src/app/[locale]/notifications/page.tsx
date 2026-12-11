import { BellOff, CircleCheck, CircleX, Flag, Trophy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { DisciplineTag } from '@/components/event-labels';
import { TellBellRead } from '@/components/notifications/mark-read';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type AppNotification } from '@/lib/api/client';
import { requireSignIn } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

type Props = PageProps<'/[locale]/notifications'>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function NotificationsPage({ searchParams }: Props) {
  const t = useTranslations('notifications');
  return (
    <main className="mx-auto w-full max-w-[760px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <h1 className="pb-2 text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {t('title')}
      </h1>
      <p className="pb-6 text-muted-foreground">{t('intro')}</p>
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Notifications searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** The visitor's notifications, newest first, 30 at a time; opening them reads them. */
async function Notifications({ searchParams }: Pick<Props, 'searchParams'>) {
  await requireSignIn('/notifications');
  const before = (await searchParams).before;
  const query = typeof before === 'string' && UUID.test(before) ? { before } : {};
  const api = await apiAsVisitor();
  const [{ data }, t, locale] = await Promise.all([
    api.GET('/me/notifications', { params: { query } }).catch(() => ({ data: undefined })),
    getTranslations('notifications'),
    getLocale() as Promise<Locale>,
  ]);
  if (!data) return <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>;
  const newest = data.items[0];
  // Seen now: read from here on, though still marked new on this visit.
  const unread = data.items.some((n) => !n.read);
  if (newest && unread) {
    await api
      .POST('/me/notifications/read', { body: { upTo: newest.createdAt } })
      .catch(() => null);
  }
  return (
    <>
      {unread && <TellBellRead />}
      {data.items.length === 0 ? (
        <div className="grid justify-items-start gap-2 rounded-[10px] border bg-card p-6">
          <BellOff aria-hidden="true" className="size-5 text-muted-foreground" />
          <p>{t('empty')}</p>
          <Link href="/account" className="font-semibold text-link hover:underline">
            {t('whatYouFollow')}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-2">
          {data.items.map((n) => (
            <Item key={n.id} notification={n} locale={locale} />
          ))}
        </ul>
      )}
      {(data.next || 'before' in query) && (
        <nav aria-label={t('pages')} className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          {'before' in query && (
            <Link
              href="/notifications"
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('newest')}
            </Link>
          )}
          {data.next && (
            <Link
              href={{ pathname: '/notifications', query: { before: data.next } }}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('older')}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

const ICONS = {
  GATE_PASSED: CircleCheck,
  OUT: CircleX,
  FINISHED: Flag,
  RESULTS: Trophy,
  RESULTS_CORRECTED: Trophy,
} as const;

/** One notification: what happened, worded in the page's language, linked to where it shows. */
function Item({ notification: n, locale }: { notification: AppNotification; locale: Locale }) {
  const t = useTranslations('notifications');
  const reasons = useTranslations('eventPage.reasons');
  const place = useTranslations('profile');
  const km = useTranslations('eventPage');
  const Icon = ICONS[n.kind];
  const horse = n.horse?.name[locale] ?? '';
  const where = n.gate
    ? t(`at.${n.gate.kind}`, { distance: km('km', { value: n.gate.distanceKm }) })
    : null;
  const results = n.kind === 'RESULTS' || n.kind === 'RESULTS_CORRECTED';
  const href = results
    ? {
        pathname: `/events/${n.event.slug}`,
        query: { tab: n.competition.discipline === 'RACING' ? 'result' : 'results' },
      }
    : { pathname: `/events/${n.event.slug}`, query: { tab: 'live', entry: n.entryId ?? '' } };
  const b = (chunks: React.ReactNode) => <bdi className="font-bold">{chunks}</bdi>;
  const headline = {
    GATE_PASSED: () => t.rich('gatePassed', { horse, where: where ?? '', b }),
    OUT: () =>
      t.rich(where ? 'outAt' : 'out', {
        horse,
        where: where ?? '',
        reason: n.reason ? reasons(n.reason) : '',
        b,
      }),
    FINISHED: () =>
      n.position
        ? t.rich('finishedPlace', { horse, place: place('place', { position: n.position }), b })
        : t.rich('finished', { horse, b }),
    RESULTS: () => t('results'),
    RESULTS_CORRECTED: () => t('resultsCorrected'),
  }[n.kind]();

  return (
    <li
      className={cn(
        'relative rounded-[10px] border bg-card',
        !n.read && 'border-s-4 border-s-primary',
      )}
    >
      <Link
        href={href}
        className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-4 hover:bg-accent/40"
      >
        <Icon aria-hidden="true" className="mt-0.5 size-5 text-muted-foreground" />
        <span className="grid gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[15.5px]">{headline}</span>
            {!n.read && (
              <span className="rounded-full bg-primary px-2 py-px text-[11.5px] font-bold text-primary-foreground">
                {t('new')}
              </span>
            )}
          </span>
          {n.rider && !results && (
            <span className="text-[14px] text-muted-foreground">
              {t('ridden', { rider: n.rider.name[locale] })}
            </span>
          )}
          {results && n.placings.length > 0 && (
            <span className="grid text-[14px]">
              {n.placings.map((p) => (
                <span key={p.entryId}>
                  {t('placing', {
                    horse: p.horse[locale],
                    rider: p.rider[locale],
                    place: p.position ? place('place', { position: p.position }) : t('notPlaced'),
                  })}
                </span>
              ))}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <DisciplineTag discipline={n.competition.discipline} />
            <bdi>{n.event.name[locale]}</bdi>·<bdi>{n.competition.class}</bdi>·
            <time dateTime={n.createdAt}>
              {formatDate(locale, n.createdAt, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </span>
        </span>
      </Link>
    </li>
  );
}
