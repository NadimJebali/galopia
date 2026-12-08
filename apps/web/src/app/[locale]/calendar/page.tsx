import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { CalendarView } from './calendar-view';

export default function CalendarPage({ searchParams }: PageProps<'/[locale]/calendar'>) {
  const t = useTranslations('calendar');
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-7 pb-12 max-[900px]:px-3.5">
      <div className="pt-[22px] pb-4">
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="mt-1 text-muted-foreground">{t('intro')}</p>
      </div>
      {/* The filters come from the address, which is only known per request. */}
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <CalendarView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
