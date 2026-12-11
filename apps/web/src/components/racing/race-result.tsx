import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Race } from '@/lib/api/client';
import { formatLengths, formatRaceTime, type RaceResult as Result } from '@/lib/racing';
import { cn } from '@/lib/utils';
import { FinishLadder } from './finish-ladder';
import { num, RaceFacts, td, th } from './race-card';
import { Silks } from './silks';
import { silksLabel } from './silks-label';

type T = Awaited<ReturnType<typeof getTranslations<'racing'>>>;

/** How far behind the horse in front: "¾ L", "neck", "dead heat". */
export function marginText(t: T, r: Result) {
  if (!r.margin) return '—';
  if (r.margin === 'LENGTHS') {
    // "1½" kept left to right in Arabic, where ½ would otherwise come first.
    return t.rich('lengths', {
      lengths: formatLengths(r.lengths ?? 0),
      n: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
    });
  }
  return t(`margins.${r.margin}`);
}

/**
 * A race's result: the finishing ladder and the finishing order with the distances between the
 * horses and their times, then those who didn't finish or didn't run.
 */
export async function RaceResult({ race, locale }: { race: Race; locale: Locale }) {
  const t = await getTranslations('racing');
  const runners = race.runners.filter((r) => r.result);
  const finishers = runners.filter((r) => r.result!.outcome === 'FINISHED');
  if (!runners.length) {
    return (
      <div className="grid gap-4">
        <RaceFacts race={race} locale={locale} />
        <p className="rounded-[10px] border bg-card p-6">{t('noResult')}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <RaceFacts race={race} locale={locale} />
      <p
        className={cn(
          'justify-self-start rounded-sm px-2 py-1 text-[13.5px] font-bold',
          race.status === 'CLOSED'
            ? 'bg-foreground text-background'
            : 'border text-muted-foreground',
        )}
      >
        {t(race.status === 'CLOSED' ? 'final' : 'provisional')}
      </p>
      {finishers.length > 0 && (
        <section className="grid gap-1 rounded-[10px] border bg-card px-[18px] py-3.5">
          <h3 className="text-[18px] font-bold">{t('ladder')}</h3>
          {finishers[0]!.result!.time !== null && (
            <p className="text-[13.5px] text-muted-foreground">
              {t('winningTime', { time: formatRaceTime(finishers[0]!.result!.time) })}
            </p>
          )}
          <FinishLadder
            label={t('ladderLabel', {
              order: finishers
                .map((r) => `${r.result!.position}. ${r.entry.horse.name[locale]}`)
                .join(', '),
            })}
            post={t('winningPost')}
            rungs={finishers.map((r) => ({
              id: r.entry.id,
              position: r.result!.position!,
              horse: r.entry.horse.name[locale],
              colour: r.silks?.colour ?? '#555A66',
              behind: r.result!.behind ?? 0,
            }))}
          />
        </section>
      )}
      <div className="relative min-w-0 overflow-x-auto rounded-[10px] border bg-card">
        <table className="w-full border-collapse text-[15px]">
          <caption className="sr-only">{t('resultTable', { race: race.class })}</caption>
          <thead>
            <tr>
              <th className={cn(th, num, 'w-14')}>{t('pos')}</th>
              <th className={cn(th, 'w-12 max-sm:hidden')}>{t('silksHeader')}</th>
              <th className={th}>{t('horseJockey')}</th>
              <th className={cn(th, num)}>{t('distanceBehind')}</th>
              <th className={cn(th, num)}>{t('time')}</th>
            </tr>
          </thead>
          <tbody>
            {runners.map((r, i) => {
              const res = r.result!;
              const finished = res.outcome === 'FINISHED';
              return (
                <tr key={r.entry.id} className={cn(!finished && 'text-muted-foreground')}>
                  <td
                    className={cn(
                      td,
                      num,
                      'font-heading text-[18px] font-bold',
                      res.position === 1 && 'text-gold-text dark:text-gold',
                    )}
                  >
                    {res.position ?? '—'}
                  </td>
                  <td className={cn(td, 'max-sm:hidden')}>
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
                    </span>
                  </td>
                  <td className={cn(td, num, 'font-heading text-[17px] whitespace-nowrap')}>
                    {finished ? (i === 0 ? '—' : marginText(t, res)) : t(`outcomes.${res.outcome}`)}
                  </td>
                  <td className={cn(td, num, 'font-heading text-[17px]')}>
                    {res.time !== null ? formatRaceTime(res.time) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
