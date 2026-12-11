import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DisciplineTag } from '@/components/event-labels';
import { Breadcrumb, Fact, HistoryTable } from '@/components/profile';
import { Follow } from '@/components/follow/follow';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { api } from '@/lib/api/client';

type Props = PageProps<'/[locale]/horses/[id]'>;

export default function HorsePage({ params }: Props) {
  const t = useTranslations('profile');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="pt-[22px] text-muted-foreground">{t('loading')}</p>}>
        <Horse params={params} />
      </Suspense>
    </main>
  );
}

async function Horse({ params }: Pick<Props, 'params'>) {
  await connection();
  const { id } = await params;
  const [{ data: horse }, t, th, tf, g, locale] = await Promise.all([
    api.GET('/horses/{id}', { params: { path: { id } } }),
    getTranslations('profile'),
    getTranslations('horses'),
    getTranslations('horseFacts'),
    getTranslations('governorates'),
    getLocale() as Promise<Locale>,
  ]);
  if (!horse) notFound(); // unknown, or not an id
  const name = horse.name[locale];
  const sexColour = [
    horse.sex && tf(`sex.${horse.sex}`),
    horse.colour && tf(`colour.${horse.colour}`).toLocaleLowerCase(locale),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Breadcrumb href="/horses" parent={th('title')} current={name} />
      <header className="grid gap-2 pt-4 pb-6">
        {horse.discipline && <DisciplineTag discipline={horse.discipline} />}
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{name}</h1>
        {horse.isSample && (
          <p className="text-[13.5px] text-muted-foreground italic">{t('sample')}</p>
        )}
        <div className="pt-1">
          <Follow kind="horse" id={horse.id} path={`/horses/${horse.id}`} />
        </div>
      </header>

      <section aria-labelledby="facts" className="rounded-[10px] border bg-card p-5">
        <h2 id="facts" className="sr-only">
          {t('facts')}
        </h2>
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-6 gap-y-4">
          <Fact label={t('breed')}>{horse.breed && tf(`breed.${horse.breed}`)}</Fact>
          <Fact label={t('sexColour')}>{sexColour}</Fact>
          <Fact label={t('foaled')}>
            {horse.bornYear !== null &&
              t('foaledValue', { year: String(horse.bornYear), age: horse.age ?? 0 })}
          </Fact>
          <Fact label={t('region')}>{horse.governorate && g(horse.governorate)}</Fact>
          <Fact label={t('owner')}>{horse.owner?.[locale]}</Fact>
          <Fact label={t('rider')}>
            {horse.rider && (
              <Link href={`/riders/${horse.rider.id}`} className="text-link hover:underline">
                {horse.rider.name[locale]}
              </Link>
            )}
          </Fact>
          <Fact label={t('club')}>{horse.club?.[locale]}</Fact>
          <Fact label={t('passport')}>{horse.passport && <bdi>{horse.passport}</bdi>}</Fact>
          {horse.feiId && (
            <Fact label={t('feiId')}>
              <bdi>{horse.feiId}</bdi>
            </Fact>
          )}
        </dl>
      </section>

      <section aria-labelledby="history" className="mt-8 grid gap-3">
        <h2 id="history" className="text-[26px] font-bold">
          {t('competitions')}
        </h2>
        {horse.history.length === 0 ? (
          <p className="text-muted-foreground">{t('noHistory')}</p>
        ) : (
          <>
            <HistoryTable
              items={horse.history}
              partner="rider"
              labelledBy="history"
              locale={locale}
            />
            {!horse.history.some((h) => h.result) && (
              <p className="text-[13.5px] text-muted-foreground">{t('resultsNote')}</p>
            )}
          </>
        )}
      </section>
    </>
  );
}
