import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { EventForm } from '@/components/organiser/event-form';
import { formOptions } from '@/components/organiser/form-options';
import { requireRole } from '@/lib/api/session';
import { saveEvent } from '../../actions';

export default function NewEventPage() {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <NewEvent />
      </Suspense>
    </main>
  );
}

async function NewEvent() {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const [t, options] = await Promise.all([
    getTranslations('organiser'),
    formOptions(await getLocale()),
  ]);
  return (
    <>
      <h1 className="pb-6 text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {t('newTitle')}
      </h1>
      <EventForm {...options} save={saveEvent} />
    </>
  );
}
