import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { CourseForm } from '@/components/organiser/course-form';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { saveCourse } from '../../../../../actions';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/course'>;

export default function CoursePage({ params }: Props) {
  const t = useTranslations('course');
  return (
    <main className="mx-auto w-full max-w-[860px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <CourseEditor params={params} />
      </Suspense>
    </main>
  );
}

async function CourseEditor({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const api = await apiAsVisitor();
  const [{ data: event }, { data: course }, t, te, locale] = await Promise.all([
    api.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/organiser/events/{id}/competitions/{competitionId}/course', {
      params: { path: { id, competitionId } },
    }),
    getTranslations('course'),
    getTranslations('eventPage'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  if (!event || !course || !competition) notFound(); // missing, someone else's, or not endurance
  return (
    <>
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{t('title')}</h1>
      <p className="pb-6 text-muted-foreground">
        <bdi>{competition.class}</bdi>
        {competition.distanceKm !== null &&
          ` · ${te('km', { value: competition.distanceKm })}`} · {event.name[locale]}
      </p>
      <CourseForm
        eventId={id}
        competitionClass={competition.class}
        course={course}
        save={saveCourse}
      />
    </>
  );
}
