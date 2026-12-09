import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { useGateName } from '@/components/gate-name';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type OfficialGate } from '@/lib/api/client';
import { requireSignIn } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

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
  const [{ data: gate }, t, locale] = await Promise.all([
    api.GET('/official/competitions/{competitionId}/gates/{gateId}', {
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
  return <GateView gate={gate} locale={locale} back={back} />;
}

function GateView({ gate, locale, back }: { gate: OfficialGate; locale: Locale; back: ReactNode }) {
  const t = useTranslations('officials.gatePage');
  const name = useGateName()(gate.gate);
  const th = 'px-4 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-4 py-3';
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
          <div className="overflow-x-auto rounded-[10px] border bg-card">
            <table aria-labelledby="expected" className="w-full border-collapse text-[15px]">
              <thead>
                <tr>
                  <th className={cn(th, 'text-end')}>{t('bib')}</th>
                  <th className={th}>{t('rider')}</th>
                  <th className={th}>{t('horse')}</th>
                </tr>
              </thead>
              <tbody>
                {gate.entries.map((entry) => {
                  const withdrawn = entry.status === 'WITHDRAWN';
                  return (
                    <tr key={entry.id} className={cn(withdrawn && 'text-muted-foreground')}>
                      <td className={cn(td, 'text-end font-bold tabular-nums')}>
                        {entry.bib ?? '—'}
                      </td>
                      <td className={td}>
                        <span className={cn(withdrawn && 'line-through')}>
                          {entry.rider.name[locale]}
                        </span>
                        {withdrawn && <span className="ms-2 text-[13px]">{t('withdrawn')}</span>}
                      </td>
                      <td className={td}>{entry.horse.name[locale]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
