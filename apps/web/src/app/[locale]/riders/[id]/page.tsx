import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DisciplineTag } from '@/components/event-labels';
import { Breadcrumb, HistoryTable, Initials } from '@/components/profile';
import { Follow } from '@/components/follow/follow';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api } from '@/lib/api/client';
import { formatDate, hasStarted } from '@/lib/dates';

type Props = PageProps<'/[locale]/riders/[id]'>;

export default function RiderPage({ params }: Props) {
  const t = useTranslations('profile');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="pt-[22px] text-muted-foreground">{t('loading')}</p>}>
        <Rider params={params} />
      </Suspense>
    </main>
  );
}

async function Rider({ params }: Pick<Props, 'params'>) {
  await connection();
  const { id } = await params;
  const [{ data: rider }, t, tr, tf, g, locale] = await Promise.all([
    api.GET('/riders/{id}', { params: { path: { id } } }),
    getTranslations('profile'),
    getTranslations('riders'),
    getTranslations('horseFacts'),
    getTranslations('governorates'),
    getLocale() as Promise<Locale>,
  ]);
  if (!rider) notFound(); // unknown, or not an id
  const name = rider.name[locale];
  const upcoming = rider.history.filter((h) => !hasStarted(h.competition.startsAt)).reverse(); // soonest first
  const past = rider.history.filter((h) => hasStarted(h.competition.startsAt));
  const meta = [
    rider.club?.name[locale],
    rider.governorate && g(rider.governorate),
    rider.licence && `${t('licence')} ${rider.licence}`,
    rider.bornYear !== null && t('born', { year: String(rider.bornYear) }),
  ].filter(Boolean);
  const panel = 'grid content-start gap-3 rounded-[10px] border bg-card p-5';

  return (
    <>
      <Breadcrumb href="/riders" parent={tr('title')} current={name} />
      <header className="flex flex-wrap items-center gap-5 pt-4 pb-6">
        <Initials name={rider.name[locale]} large />
        <div className="grid gap-1.5">
          <span className="flex flex-wrap gap-x-4">
            {rider.disciplines.map((d) => (
              <DisciplineTag key={d} discipline={d} />
            ))}
          </span>
          <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{name}</h1>
          {meta.length > 0 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              {meta.map((m) => (
                <span key={String(m)}>
                  <bdi>{m}</bdi>
                </span>
              ))}
            </p>
          )}
          {rider.isSample && (
            <p className="text-[13.5px] text-muted-foreground italic">{t('sample')}</p>
          )}
          <div className="pt-1">
            <Follow kind="rider" id={rider.id} path={`/riders/${rider.id}`} />
          </div>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="past" className="grid gap-3">
          <h2 id="past" className="text-[26px] font-bold">
            {t('past')}
          </h2>
          {past.length === 0 ? (
            <p className="text-muted-foreground">{t('noPast')}</p>
          ) : (
            <>
              <HistoryTable items={past} partner="horse" labelledBy="past" locale={locale} />
              {!past.some((h) => h.result) && (
                <p className="text-[13.5px] text-muted-foreground">{t('resultsNote')}</p>
              )}
            </>
          )}
        </section>

        <div className="grid gap-5">
          <section aria-labelledby="horses" className={panel}>
            <h2 id="horses" className="text-[22px] font-bold">
              {t('horses')}
            </h2>
            {rider.horses.length === 0 ? (
              <p className="text-muted-foreground">{t('noHistory')}</p>
            ) : (
              <ul className="grid gap-2">
                {rider.horses.map((horse) => (
                  <li key={horse.id}>
                    <Link
                      href={`/horses/${horse.id}`}
                      className="flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 hover:bg-accent"
                    >
                      <span className="grid">
                        <span className="font-semibold">{horse.name[locale]}</span>
                        <span className="text-[13.5px] text-muted-foreground">
                          {[
                            horse.breed && tf(`breed.${horse.breed}`),
                            horse.age !== null && t('age', { age: horse.age }),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="next" className={panel}>
            <h2 id="next" className="text-[22px] font-bold">
              {t('next')}
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-muted-foreground">{t('nothingNext')}</p>
            ) : (
              <ul className="grid gap-2">
                {upcoming.map((item) => (
                  <li key={item.entryId}>
                    <Link
                      href={`/events/${item.event.slug}`}
                      className="grid rounded-md border px-3 py-2.5 hover:bg-accent"
                    >
                      <span className="font-semibold">{item.event.name[locale]}</span>
                      <span className="text-[13.5px] text-muted-foreground">
                        {formatDate(locale, item.competition.startsAt, {
                          day: 'numeric',
                          month: 'long',
                        })}{' '}
                        · <bdi>{item.competition.class}</bdi> · {item.horse.name[locale]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
