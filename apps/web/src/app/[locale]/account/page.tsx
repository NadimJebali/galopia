import { MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { DisciplineTag, StatusChip } from '@/components/event-labels';
import { Unfollow } from '@/components/follow/unfollow';
import { NotificationSettingsForm } from '@/components/notifications/settings-form';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type Following } from '@/lib/api/client';
import { requireSignIn } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';

export default function AccountPage() {
  const t = useTranslations('account');
  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <h1 className="pb-6 text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {t('title')}
      </h1>
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <FollowingList />
      </Suspense>
      <Suspense>
        <NotificationChoices />
      </Suspense>
    </main>
  );
}

/** Which news of what they follow the visitor hears about. */
async function NotificationChoices() {
  await requireSignIn('/account');
  const api = await apiAsVisitor();
  const [{ data }, t] = await Promise.all([
    api.GET('/me/notification-settings').catch(() => ({ data: undefined })),
    getTranslations('notifications.settings'),
  ]);
  if (!data) return null;
  return (
    <section aria-labelledby="notification-settings" className="mt-10 grid gap-4">
      <div>
        <h2 id="notification-settings" className="text-[28px] font-bold">
          {t('title')}
        </h2>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>
      <NotificationSettingsForm initial={data} />
    </section>
  );
}

/** Everything the visitor follows, in three groups, each thing with its Unfollow. */
async function FollowingList() {
  await requireSignIn('/account');
  const api = await apiAsVisitor();
  const [{ data }, t, g, locale] = await Promise.all([
    api.GET('/me/follows').catch(() => ({ data: undefined })),
    getTranslations('account'),
    getTranslations('governorates'),
    getLocale() as Promise<Locale>,
  ]);
  if (!data) return <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>;
  const collator = new Intl.Collator(locale);
  const byName = <T extends { name: Following['horses'][number]['name'] }>(a: T, b: T) =>
    collator.compare(a.name[locale], b.name[locale]);
  return (
    <section aria-labelledby="following" className="grid gap-5">
      <div>
        <h2 id="following" className="text-[28px] font-bold">
          {t('following')}
        </h2>
        <p className="text-muted-foreground">{t('followingHint')}</p>
      </div>
      <Group
        id="events"
        title={t('events')}
        empty={t('noEvents')}
        browse={['/calendar', t('browseEvents')]}
      >
        {data.events.map((e) => (
          <Row key={e.id} unfollow={<Unfollow kind="event" id={e.id} name={e.name[locale]} />}>
            <span className="flex flex-wrap items-center gap-2">
              <DisciplineTag discipline={e.discipline} />
              <StatusChip status={e.status} />
            </span>
            <Link
              href={`/events/${e.slug}`}
              className="font-heading text-xl font-bold hover:underline"
            >
              {e.name[locale]}
            </Link>
            <span className="flex items-center gap-1 text-[13.5px] text-muted-foreground">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              <span>
                <bdi>{e.venue[locale]}</bdi>
                {locale === 'ar' ? '، ' : ', '}
                {g(e.governorate)} ·{' '}
                {formatDate(locale, e.startsAt, { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </span>
          </Row>
        ))}
      </Group>
      <Group
        id="horses"
        title={t('horses')}
        empty={t('noHorses')}
        browse={['/horses', t('browseHorses')]}
      >
        {data.horses.toSorted(byName).map((h) => (
          <Row key={h.id} unfollow={<Unfollow kind="horse" id={h.id} name={h.name[locale]} />}>
            {h.discipline && <DisciplineTag discipline={h.discipline} />}
            <Link
              href={`/horses/${h.id}`}
              className="font-heading text-xl font-bold hover:underline"
            >
              {h.name[locale]}
            </Link>
            {h.club && (
              <span className="text-[13.5px] text-muted-foreground">{h.club[locale]}</span>
            )}
          </Row>
        ))}
      </Group>
      <Group
        id="riders"
        title={t('riders')}
        empty={t('noRiders')}
        browse={['/riders', t('browseRiders')]}
      >
        {data.riders.toSorted(byName).map((r) => (
          <Row key={r.id} unfollow={<Unfollow kind="rider" id={r.id} name={r.name[locale]} />}>
            {r.disciplines.length > 0 && (
              <span className="flex flex-wrap gap-x-4">
                {r.disciplines.map((d) => (
                  <DisciplineTag key={d} discipline={d} />
                ))}
              </span>
            )}
            <Link
              href={`/riders/${r.id}`}
              className="font-heading text-xl font-bold hover:underline"
            >
              {r.name[locale]}
            </Link>
            {r.club && (
              <span className="text-[13.5px] text-muted-foreground">{r.club.name[locale]}</span>
            )}
          </Row>
        ))}
      </Group>
    </section>
  );
}

function Group({
  id,
  title,
  empty,
  browse: [href, browse],
  children,
}: {
  id: string;
  title: string;
  empty: string;
  browse: [string, string];
  children: ReactNode[];
}) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-[10px] border bg-card">
      <h3 id={id} className="border-b px-[18px] py-3 text-[20px] font-bold">
        {title}
        {children.length > 0 && (
          <span className="ms-2 font-sans text-[14px] font-semibold text-muted-foreground">
            {children.length}
          </span>
        )}
      </h3>
      {children.length > 0 ? (
        <ul>{children}</ul>
      ) : (
        <p className="px-[18px] py-4 text-muted-foreground">
          {empty}{' '}
          <Link href={href} className="font-semibold text-link hover:underline">
            {browse}
          </Link>
        </p>
      )}
    </section>
  );
}

function Row({ unfollow, children }: { unfollow: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4 border-t px-[18px] py-3 first:border-t-0">
      <div className="grid min-w-0 flex-1 justify-items-start gap-0.5">{children}</div>
      {unfollow}
    </li>
  );
}
