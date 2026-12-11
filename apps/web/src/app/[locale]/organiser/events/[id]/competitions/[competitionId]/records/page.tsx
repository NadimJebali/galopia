import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { useGateName } from '@/components/gate-name';
import { RecordCorrection } from '@/components/organiser/record-correction';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type Entry, type GateRecordView, type Standings } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import { describeReason } from '@/lib/fei';
import { formatPhone } from '@/lib/phone';
import { cn } from '@/lib/utils';

type Props = PageProps<'/[locale]/organiser/events/[id]/competitions/[competitionId]/records'>;

export default function RecordsPage({ params }: Props) {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <Records params={params} />
      </Suspense>
    </main>
  );
}

async function Records({ params }: Pick<Props, 'params'>) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id, competitionId } = await params;
  const api = await apiAsVisitor();
  const path = { params: { path: { id, competitionId } } };
  const [{ data: event }, { data: records }, { data: entries }, { data: standings }, te, locale] =
    await Promise.all([
      api.GET('/organiser/events/{id}', { params: { path: { id } } }),
      api.GET('/organiser/events/{id}/competitions/{competitionId}/records', path),
      api.GET('/organiser/events/{id}/competitions/{competitionId}/entries', path),
      api.GET('/competitions/{id}/standings', { params: { path: { id: competitionId } } }),
      getTranslations('eventPage'),
      getLocale() as Promise<Locale>,
    ]);
  const competition = event?.competitions.find((c) => c.id === competitionId);
  if (!event || !records || !competition) notFound(); // missing, or someone else's
  return (
    <RecordsView
      eventId={id}
      competitionId={competitionId}
      title={`${competition.class}${competition.distanceKm !== null ? ` · ${te('km', { value: competition.distanceKm })}` : ''} · ${event.name[locale]}`}
      live={competition.status === 'LIVE'}
      records={records}
      entries={new Map((entries ?? []).map((e) => [e.id, e]))}
      gates={standings?.gates ?? []}
      locale={locale}
    />
  );
}

function RecordsView({
  eventId,
  competitionId,
  title,
  live,
  records,
  entries,
  gates,
  locale,
}: {
  eventId: string;
  competitionId: string;
  title: string;
  live: boolean;
  records: GateRecordView[];
  entries: Map<string, Entry>;
  gates: Standings['gates'];
  locale: Locale;
}) {
  const t = useTranslations('organiser.records');
  const tg = useTranslations('officials.gatePage');
  const gateName = useGateName();
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-3 align-top';
  const value = (r: GateRecordView) =>
    r.void
      ? t('removed')
      : r.kind === 'HEART_RATE'
        ? `${r.heartRate} bpm`
        : r.result === 'OUT'
          ? tg('outResult', {
              reason: r.reason ? describeReason(tg(`reasons.${r.reason}`), r.reason) : '',
            })
          : r.result === 'PASS'
            ? tg('passResult')
            : '';
  return (
    <div className="grid gap-6">
      <nav className="text-[14px]">
        <Link
          href={`/organiser/events/${eventId}`}
          className="font-semibold text-link hover:underline"
        >
          {t('back')}
        </Link>
      </nav>
      <header className="grid gap-1">
        <h1 id="records" className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{title}</bdi>
        </p>
        <p className="mt-1 max-w-[70ch] text-[14.5px]">{t(live ? 'intro' : 'notLive')}</p>
      </header>
      {records.length === 0 ? (
        <p className="rounded-[10px] border bg-card p-6">{t('empty')}</p>
      ) : (
        <div className="overflow-x-auto rounded-[10px] border bg-card">
          <table aria-labelledby="records" className="w-full border-collapse text-[15px]">
            <thead>
              <tr>
                <th className={th}>{t('time')}</th>
                <th className={th}>{t('gate')}</th>
                <th className={cn(th, 'text-end')}>{tg('bib')}</th>
                <th className={th}>{tg('horse')}</th>
                <th className={th}>{t('record')}</th>
                <th className={th}>{t('recordedBy')}</th>
                <th className={th}>
                  <span className="sr-only">{t('correction')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const entry = entries.get(r.entryId);
                const gate = gates.find((g) => g.id === r.gateId);
                const old = r.supersededById !== null;
                const kind = tg(`kinds.${r.kind}`);
                return (
                  <tr key={r.id} className={cn(old && 'text-muted-foreground')}>
                    <td className={cn(td, 'tabular-nums whitespace-nowrap')}>
                      {formatDate(locale, r.officialTime, {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hourCycle: 'h23',
                      })}
                      {r.handTyped && (
                        <span className="block text-[12.5px] font-semibold text-muted-foreground">
                          {tg('typedByHand')}
                        </span>
                      )}
                    </td>
                    <td className={td}>{gate ? gateName(gate) : '—'}</td>
                    <td className={cn(td, 'text-end font-heading font-bold tabular-nums')}>
                      {entry?.bib ?? '—'}
                    </td>
                    <td className={td}>{entry ? entry.horse.name[locale] : '—'}</td>
                    <td className={td}>
                      <span className={cn(old && 'line-through')}>
                        <b className="font-semibold">{kind}</b>
                        {value(r) && <> · {value(r)}</>}
                      </span>
                      {r.supersedesId && (
                        <span className="block text-[13px] font-semibold text-ink-soft">
                          {t('correctionOf')}
                        </span>
                      )}
                      {r.note && (
                        <span className="block text-[13.5px] text-muted-foreground italic">
                          <bdi>{r.note}</bdi>
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      {/* Officials sign in by phone: their name is their number until they set one. */}
                      {/^\+\d+$/.test(r.recordedBy.name) ? (
                        <span dir="ltr" className="whitespace-nowrap">
                          {formatPhone(r.recordedBy.name)}
                        </span>
                      ) : (
                        <bdi>{r.recordedBy.name}</bdi>
                      )}
                    </td>
                    <td className={td}>
                      {old ? (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[12.5px] font-bold">
                          {t('corrected')}
                        </span>
                      ) : (
                        live &&
                        !r.void && (
                          <RecordCorrection
                            eventId={eventId}
                            competitionId={competitionId}
                            record={r}
                            label={t('correctLabel', { kind, bib: entry?.bib ?? '—' })}
                          />
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
