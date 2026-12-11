import { ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Race } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { Silks } from './silks';
import { silksLabel } from './silks-label';

export const th =
  'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
export const td = 'border-t px-3 py-2.5 align-middle';
export const num = 'text-end tabular-nums';

/** The race's facts, and the note that there's no betting. */
export async function RaceFacts({ race, locale }: { race: Race; locale: Locale }) {
  const t = await getTranslations('racing');
  const runners = race.runners.filter((r) => r.entry.status === 'ENTERED').length;
  const facts = [
    race.distanceM !== null && [t('distance'), t('metres', { m: race.distanceM })],
    [t('runnersLabel'), t('runners', { n: runners })],
    race.going && [t('goingLabel'), t(`going.${race.going}`)],
  ].filter((f): f is string[] => !!f);
  return (
    <div className="grid gap-0 rounded-[10px] border bg-card">
      <dl className="flex flex-wrap gap-x-10 gap-y-3 px-[18px] py-3.5">
        {facts.map(([label, value]) => (
          <div key={label} className="grid">
            <dt className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase">
              {label}
            </dt>
            <dd className="font-heading text-[22px] font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <p
        data-no-betting
        className="flex gap-2.5 border-t px-[18px] py-3 text-[14px] text-muted-foreground"
        lang={locale}
      >
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-recovery" />
        {t('noBetting')}
      </p>
    </div>
  );
}

/** The race card: every runner with silks, jockey, trainer, draw, weight, rating and form. */
export async function RaceCard({ race, locale }: { race: Race; locale: Locale }) {
  const t = await getTranslations('racing');
  const runners = race.runners.toSorted(
    (a, b) => (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity),
  );
  return (
    <div className="grid gap-4">
      <RaceFacts race={race} locale={locale} />
      <div className="relative min-w-0 overflow-x-auto rounded-[10px] border bg-card">
        <table className="w-full min-w-[640px] border-collapse text-[15px]">
          <caption className="sr-only">{t('cardTable', { race: race.class })}</caption>
          <thead>
            <tr>
              <th className={cn(th, num, 'w-12')}>{t('number')}</th>
              <th className={cn(th, 'w-12')}>{t('silksHeader')}</th>
              <th className={th}>{t('horseJockey')}</th>
              <th className={th}>{t('trainer')}</th>
              <th className={cn(th, num)}>{t('draw')}</th>
              <th className={cn(th, num)}>{t('weight')}</th>
              <th className={cn(th, num)}>{t('rating')}</th>
              <th className={cn(th, num)}>{t('form')}</th>
            </tr>
          </thead>
          <tbody>
            {runners.map((r) => {
              const out = r.entry.status === 'WITHDRAWN';
              return (
                <tr key={r.entry.id} className={cn(out && 'text-muted-foreground')}>
                  <td className={cn(td, num, 'font-heading text-[18px] font-bold')}>
                    {r.entry.bib ?? '—'}
                  </td>
                  <td className={td}>
                    <Silks silks={r.silks} label={silksLabel(t, r.silks)} />
                  </td>
                  <td className={td}>
                    <Link
                      href={`/horses/${r.entry.horse.id}`}
                      className="block font-semibold hover:underline"
                    >
                      {r.entry.horse.name[locale]}
                    </Link>
                    <span className="text-[13.5px] text-muted-foreground">
                      {r.entry.rider.name[locale]}
                      {out && <> · {t('withdrawn')}</>}
                    </span>
                  </td>
                  <td className={cn(td, 'text-[14px]')}>{r.trainer ?? '—'}</td>
                  <td className={cn(td, num, 'font-heading text-[17px]')}>{r.draw ?? '—'}</td>
                  <td className={cn(td, num, 'font-heading text-[17px] whitespace-nowrap')}>
                    {r.weightKg !== null ? t('kg', { kg: r.weightKg }) : '—'}
                  </td>
                  <td className={cn(td, num, 'font-heading text-[17px]')}>{r.rating ?? '—'}</td>
                  <td className={cn(td, num, 'font-heading text-[17px] whitespace-nowrap')}>
                    {r.form.length ? (
                      <span dir="ltr">
                        {r.form.map((f, i) => (
                          <span key={i}>
                            {i > 0 && '-'}
                            <span
                              className={cn(f === '1' && 'font-bold text-gold-text dark:text-gold')}
                            >
                              {f}
                            </span>
                          </span>
                        ))}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="border-t px-4 py-2.5 text-[12.5px] text-muted-foreground">{t('formHint')}</p>
      </div>
    </div>
  );
}
