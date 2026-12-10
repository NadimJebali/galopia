import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Standing, Standings } from '@/lib/api/client';
import { formatDate } from '@/lib/dates';
import { formatDuration } from '@/lib/durations';
import { TimingCharts } from './timing-charts';

/** One horse's ride, gate by gate, with its heart rate and speed charts. */
export function HorsePanel({
  standing: r,
  standings: s,
  gateName,
  locale,
}: {
  standing: Standing;
  standings: Standings;
  gateName: (gateId: string) => string;
  locale: Locale;
}) {
  const t = useTranslations('eventPage');
  const clock = (iso: string | null) =>
    iso
      ? formatDate(locale, iso, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        })
      : '—';
  const vetted = s.gates.filter((g) => g.kind !== 'CHECKPOINT');
  const passage = (gateId: string) => r.gates.find((p) => p.gateId === gateId);
  const heartRates = vetted.map((g) => ({
    gate: gateName(g.id),
    value: passage(g.id)?.heartRate ?? null,
  }));
  const speeds = s.gates.flatMap((g) => {
    const speed = passage(g.id)?.speedKmh;
    return speed != null ? [{ gate: gateName(g.id), value: Math.round(speed * 10) / 10 }] : [];
  });
  const list = (points: { gate: string; value: number | null }[], unit: string) =>
    points
      .filter((p) => p.value !== null)
      .map((p) => `${p.gate} ${p.value}${unit}`)
      .join(', ') || t('panelNone');
  const id = `horse-${r.entry.id}`;
  const th = 'px-2 py-2 text-start text-[12px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-2 py-2 tabular-nums';

  return (
    <section
      aria-labelledby={id}
      className="grid content-start gap-4 rounded-lg border bg-card p-4"
    >
      <header className="grid gap-0.5">
        <h3 id={id} className="text-[22px] font-bold">
          {r.entry.horse.name[locale]}
        </h3>
        <p className="text-[13.5px] text-muted-foreground">
          <bdi dir="ltr">#{r.entry.bib ?? '—'}</bdi> · {r.entry.rider.name[locale]} ·{' '}
          <Link
            href={`/horses/${r.entry.horse.id}`}
            className="font-semibold text-link hover:underline"
          >
            {t('horseRecord')}
          </Link>
        </p>
      </header>
      {r.gates.length === 0 ? (
        <p className="text-muted-foreground">{t('panelNone')}</p>
      ) : (
        <>
          <TimingCharts
            heartRates={heartRates}
            speeds={speeds}
            limit={s.heartRateLimit}
            rtl={locale === 'ar'}
            labels={{
              heartRate: t('chartHeartRate', {
                values: list(heartRates, ''),
                limit: s.heartRateLimit,
              }),
              speed: t('chartSpeed', { values: list(speeds, ' km/h') }),
              limit: t('chartLimit', { limit: s.heartRateLimit }),
            }}
          />
          {/* Focusable, so keyboard users can scroll it when it is wider than the panel. */}
          <div
            role="region"
            aria-label={t('panelTable')}
            tabIndex={0}
            className="overflow-x-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr>
                  <th className={th}>{t('panelGate')}</th>
                  <th className={th}>{t('panelArrival')}</th>
                  <th className={th}>{t('panelRecovery')}</th>
                  <th className={th}>{t('panelHeartRate')}</th>
                  <th className={th}>{t('panelSpeed')}</th>
                </tr>
              </thead>
              <tbody>
                {s.gates.map((g) => {
                  const p = passage(g.id);
                  return (
                    <tr key={g.id}>
                      <th scope="row" className={`${td} text-start font-semibold`}>
                        {gateName(g.id)}
                      </th>
                      <td className={td}>{clock(p?.arrival ?? null)}</td>
                      <td className={td}>
                        {p?.recoveryMs != null ? formatDuration(p.recoveryMs) : '—'}
                      </td>
                      <td className={`${td} font-heading text-[15px] font-bold`}>
                        {p?.heartRate ?? '—'}
                        {p?.result === 'OUT' && (
                          <span className="ms-1 font-sans text-[12px] font-semibold text-live-text">
                            {t('out')}
                          </span>
                        )}
                      </td>
                      <td className={td}>{p?.speedKmh != null ? p.speedKmh.toFixed(1) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
