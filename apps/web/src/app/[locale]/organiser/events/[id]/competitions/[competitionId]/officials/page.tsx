import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { useGateName } from '@/components/gate-name';
import { OfficialInvite } from '@/components/organiser/official-invite';
import { OfficialRemove } from '@/components/organiser/official-remove';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type CompetitionOfficials } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { formatPhone } from '@/lib/phone';
import { cn } from '@/lib/utils';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/officials'>;
type Gate = CompetitionOfficials['gates'][number];

export default function OfficialsPage({ params }: Props) {
  const t = useTranslations('officials');
  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Officials params={params} />
      </Suspense>
    </main>
  );
}

async function Officials({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const api = await apiAsVisitor();
  const [{ data: event }, { data: officials }, t, te, locale] = await Promise.all([
    api.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/organiser/events/{id}/competitions/{competitionId}/officials', {
      params: { path: { id, competitionId } },
    }),
    getTranslations('officials.organiser'),
    getTranslations('eventPage'),
    getLocale() as Promise<Locale>,
  ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  if (!event || !officials || !competition) notFound(); // missing, or someone else's
  const { gates } = officials;
  const covered = gates.filter((g) => g.covered).length;

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{competition.class}</bdi>
          {competition.distanceKm !== null &&
            ` · ${te('km', { value: competition.distanceKm })}`} · {event.name[locale]}
        </p>
        {gates.length > 0 && (
          <p className="mt-2 font-semibold">{t('coverage', { covered, total: gates.length })}</p>
        )}
      </header>
      {gates.length === 0 ? (
        <p className="rounded-[10px] border bg-card p-6">
          {t('noGates')}{' '}
          <Link
            href={`/organiser/events/${id}/competitions/${competitionId}/course`}
            className="font-semibold text-link hover:underline"
          >
            {t('courseLink')}
          </Link>
        </p>
      ) : (
        <>
          <ol className="grid gap-3">
            {gates.map((gate) => (
              <li key={gate.id}>
                <GateOfficials gate={gate} eventId={id} competitionId={competitionId} />
              </li>
            ))}
          </ol>
          <Invite gates={gates} eventId={id} competitionId={competitionId} />
        </>
      )}
    </div>
  );
}

function Invite({
  gates,
  eventId,
  competitionId,
}: {
  gates: Gate[];
  eventId: string;
  competitionId: string;
}) {
  const gateName = useGateName();
  return (
    <OfficialInvite
      eventId={eventId}
      competitionId={competitionId}
      gates={gates.map((g) => ({ id: g.id, name: gateName(g) }))}
    />
  );
}

function GateOfficials({
  gate,
  eventId,
  competitionId,
}: {
  gate: Gate;
  eventId: string;
  competitionId: string;
}) {
  const t = useTranslations('officials.organiser');
  const name = useGateName()(gate);
  const chip =
    'inline-flex h-[26px] items-center rounded-[4px] border px-[9px] text-[13px] font-semibold whitespace-nowrap';
  return (
    <section
      aria-labelledby={`gate-${gate.id}`}
      className="grid gap-3 rounded-[10px] border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`gate-${gate.id}`} className="text-[20px] font-bold">
          {name}
        </h2>
        <span className={cn(chip, gate.covered ? 'border-foreground/40' : 'text-muted-foreground')}>
          {gate.covered ? t('covered') : t('notCovered')}
        </span>
      </div>
      {gate.officials.length === 0 ? (
        <p className="text-muted-foreground">{t('noOfficial')}</p>
      ) : (
        <ul className="grid gap-2">
          {gate.officials.map((o) => {
            const number = formatPhone(o.phoneNumber);
            const named = o.name && o.name !== o.phoneNumber ? o.name : null;
            return (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t pt-2"
              >
                <span className="grid">
                  {named && <span className="font-semibold">{named}</span>}
                  <bdi dir="ltr" className={cn(!named && 'font-semibold')}>
                    {number}
                  </bdi>
                </span>
                <span className="flex items-center gap-3">
                  <span
                    className={cn(chip, o.status === 'ACCEPTED' && 'bg-foreground text-background')}
                  >
                    {o.status === 'ACCEPTED' ? t('accepted') : t('invited')}
                  </span>
                  <OfficialRemove
                    eventId={eventId}
                    competitionId={competitionId}
                    assignmentId={o.id}
                    official={named ?? number}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
