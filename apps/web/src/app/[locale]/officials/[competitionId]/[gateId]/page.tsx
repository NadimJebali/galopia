import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { useGateName } from '@/components/gate-name';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type OfficialGate, type Passage, type Standing } from '@/lib/api/client';
import { requireSignIn } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import type { OwnRecord } from '@/lib/officials/gate-queue';
import { GateRecorder } from './gate-recorder';

type Props = PageProps<'/[locale]/officials/[competitionId]/[gateId]'>;

/** An official's gate, with the horses expected there. Recording them comes with timing. */
export default function GatePage({ params }: Props) {
  const t = useTranslations('officials');
  return (
    <main className="mx-auto w-full max-w-[900px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Gate params={params} />
      </Suspense>
    </main>
  );
}

async function Gate({ params }: Pick<Props, 'params'>) {
  const { competitionId, gateId } = await params;
  await requireSignIn(`/officials/${competitionId}/${gateId}`, 'phone');
  const api = await apiAsVisitor();
  const [{ data: gate }, { data: standings }, { data: mine }, t, locale] = await Promise.all([
    api.GET('/official/competitions/{competitionId}/gates/{gateId}', {
      params: { path: { competitionId, gateId } },
    }),
    api.GET('/competitions/{id}/standings', { params: { path: { id: competitionId } } }),
    // The official's own records here, to correct them.
    api.GET('/official/competitions/{competitionId}/gates/{gateId}/records', {
      params: { path: { competitionId, gateId } },
    }),
    getTranslations('officials.gatePage'),
    getLocale() as Promise<Locale>,
  ]);
  const back = (
    <Link href="/officials" className="font-semibold text-link hover:underline">
      {t('back')}
    </Link>
  );
  if (!gate)
    return (
      <div className="grid justify-items-start gap-3 rounded-[10px] border bg-card p-6">
        <p>{t('notAssigned')}</p>
        {back}
      </div>
    );
  // What has been recorded here so far, per horse.
  // Horses the rules put out here (late, or over the heart-rate limit), with the reason.
  const outHere = new Map(
    (standings?.standings ?? []).flatMap((st) =>
      st.state === 'OUT' && st.outAtGateId === gateId ? [[st.entry.id, st.reason] as const] : [],
    ),
  );
  const outEarlier = new Set(
    (standings?.standings ?? [])
      .filter((st) => st.state === 'OUT' && st.outAtGateId !== gateId)
      .map((st) => st.entry.id),
  );
  const passages = new Map(
    (standings?.standings ?? []).flatMap((st) => {
      const p = st.gates.find((g) => g.gateId === gateId);
      return p ? [[st.entry.id, p] as const] : [];
    }),
  );
  const own = Map.groupBy(
    (mine ?? []).map((r): OwnRecord & { entryId: string } => ({
      id: r.id,
      entryId: r.entryId,
      kind: r.kind,
      officialTime: r.officialTime,
      handTyped: r.handTyped,
      heartRate: r.heartRate ?? undefined,
      result: r.result ?? undefined,
      reason: r.reason ?? undefined,
      supersedes: r.supersedesId ?? undefined,
    })),
    (r) => r.entryId,
  );
  return (
    <GateView
      gate={gate}
      own={own}
      passages={passages}
      outEarlier={outEarlier}
      outHere={outHere}
      live={standings?.status === 'LIVE'}
      heartRateLimit={standings?.heartRateLimit ?? 64}
      presentationMinutes={
        (gate.gate.kind === 'FINISH'
          ? standings?.finalPresentationMinutes
          : standings?.presentationMinutes) ?? 15
      }
      restMinutes={standings?.gates.find((g) => g.id === gateId)?.restMinutes ?? 0}
      locale={locale}
      back={back}
      renderedAt={new Date().toISOString()}
    />
  );
}

function GateView({
  gate,
  own,
  passages,
  outEarlier,
  outHere,
  live,
  heartRateLimit,
  presentationMinutes,
  restMinutes,
  locale,
  back,
  renderedAt,
}: {
  gate: OfficialGate;
  own: Map<string, OwnRecord[]>;
  passages: Map<string, Passage>;
  outEarlier: Set<string>;
  outHere: Map<string, Standing['reason']>;
  live: boolean;
  heartRateLimit: number;
  presentationMinutes: number;
  restMinutes: number;
  locale: Locale;
  back: ReactNode;
  renderedAt: string;
}) {
  const t = useTranslations('officials.gatePage');
  const name = useGateName()(gate.gate);
  return (
    <div className="grid gap-6">
      <nav className="text-[14px]">{back}</nav>
      <header className="grid gap-1">
        <h1 className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">{name}</h1>
        <p className="text-muted-foreground">
          {gate.event.name[locale]} · <bdi>{gate.competition.class}</bdi> ·{' '}
          {formatDate(locale, gate.competition.startsAt, {
            day: 'numeric',
            month: 'long',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </header>
      <section aria-labelledby="expected" className="grid gap-3">
        <h2 id="expected" className="text-[26px] font-bold">
          {t('expected')}
        </h2>
        {gate.entries.length === 0 ? (
          <p className="text-muted-foreground">{t('noEntries')}</p>
        ) : (
          <GateRecorder
            live={live}
            heartRateLimit={heartRateLimit}
            presentationMinutes={presentationMinutes}
            restMinutes={restMinutes}
            competitionId={gate.competition.id}
            gateId={gate.gate.id}
            gateKind={gate.gate.kind}
            locale={locale}
            renderedAt={renderedAt}
            rows={gate.entries.map((e) => ({
              entryId: e.id,
              bib: e.bib,
              rider: e.rider.name[locale],
              horse: e.horse.name[locale],
              withdrawn: e.status === 'WITHDRAWN',
              outEarlier: outEarlier.has(e.id),
              outHere: outHere.has(e.id) ? (outHere.get(e.id) ?? null) : undefined,
              passage: passages.get(e.id) ?? null,
              mine: own.get(e.id) ?? [],
            }))}
          />
        )}
      </section>
    </div>
  );
}
