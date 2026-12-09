import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { useGateName } from '@/components/gate-name';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type Assignment } from '@/lib/api/client';
import { requireSignIn } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import { formatPhone } from '@/lib/phone';
import { AcceptButton } from './accept-button';

/** Where an official lands from the invitation's text message. */
export default function OfficialsPage() {
  const t = useTranslations('officials');
  return (
    <main className="mx-auto w-full max-w-[760px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
        {t('mine.title')}
      </h1>
      <p className="mt-1 mb-6 text-muted-foreground">{t('mine.intro')}</p>
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Assignments />
      </Suspense>
    </main>
  );
}

async function Assignments() {
  const user = await requireSignIn('/officials', 'phone');
  const api = await apiAsVisitor();
  const [{ data: assignments }, t, locale] = await Promise.all([
    api.GET('/me/assignments'),
    getTranslations('officials.mine'),
    getLocale() as Promise<Locale>,
  ]);
  if (!assignments) return <p className="rounded-[10px] border bg-card p-6">{t('unavailable')}</p>;
  const invited = assignments.filter((a) => a.status === 'INVITED');
  const accepted = assignments.filter((a) => a.status === 'ACCEPTED');
  if (assignments.length === 0)
    return (
      <p className="rounded-[10px] border bg-card p-6">
        {user.phoneNumber ? t('none', { number: formatPhone(user.phoneNumber) }) : t('noPhone')}
      </p>
    );
  return (
    <div className="grid gap-8">
      {invited.length > 0 && (
        <section aria-labelledby="invitations" className="grid gap-3">
          <h2 id="invitations" className="text-[26px] font-bold">
            {t('invitations')}
          </h2>
          {invited.map((a) => (
            <AssignmentCard key={a.id} assignment={a} locale={locale} />
          ))}
        </section>
      )}
      {accepted.length > 0 && (
        <section aria-labelledby="accepted" className="grid gap-3">
          <h2 id="accepted" className="text-[26px] font-bold">
            {t('gates')}
          </h2>
          {accepted.map((a) => (
            <AssignmentCard key={a.id} assignment={a} locale={locale} />
          ))}
        </section>
      )}
    </div>
  );
}

function AssignmentCard({ assignment: a, locale }: { assignment: Assignment; locale: Locale }) {
  const t = useTranslations('officials.mine');
  const gateName = useGateName();
  const titleId = `assignment-${a.id}`;
  return (
    <article aria-labelledby={titleId} className="grid gap-3 rounded-[10px] border bg-card p-5">
      <div className="grid gap-1">
        <h3 id={titleId} className="text-[20px] font-bold">
          {a.event.name[locale]}
        </h3>
        <p className="text-muted-foreground">
          <bdi>{a.competition.class}</bdi> · {gateName(a.gate)}
        </p>
        <p className="text-[14px] text-muted-foreground">
          {formatDate(locale, a.competition.startsAt, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </div>
      {a.status === 'INVITED' ? (
        <AcceptButton id={a.id} />
      ) : (
        <Link
          href={`/officials/${a.competition.id}/${a.gate.id}`}
          className="inline-flex w-fit items-center gap-1.5 font-semibold text-link hover:underline"
        >
          {t('open')}
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      )}
    </article>
  );
}
