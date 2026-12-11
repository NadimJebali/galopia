import { getTranslations } from 'next-intl/server';
import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { JumpingClass, JumpingRound, JumpingStanding } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { ArenaPlan, FenceStrip } from './arena-plan';

export type JumpingQuery = { view?: string; entry?: string; round?: string };

const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
const td = 'border-t px-3 py-2.5 align-top';
const num = 'text-end tabular-nums';

/**
 * A show-jumping class's results (docs/DESIGN.md): the standings or the start order beside the
 * arena plan of the chosen pair's round, with the fences they knocked in madder and listed by
 * number in the fence strip. Round 1 and the jump-off are shown one at a time.
 */
export async function JumpingResults({
  jumping: c,
  slug,
  query,
  locale,
}: {
  jumping: JumpingClass;
  slug: string;
  query: JumpingQuery;
  locale: Locale;
}) {
  const t = await getTranslations('jumping');
  const order = query.view === 'order';
  const rows = order
    ? c.standings.toSorted((a, b) => (a.startOrder ?? Infinity) - (b.startOrder ?? Infinity))
    : c.standings;
  const selected =
    c.standings.find((s) => s.entry.id === query.entry) ??
    c.standings.find((s) => s.round1) ??
    c.standings[0];
  const jumpOff = query.round === 'jump-off' && selected?.jumpOff ? selected.jumpOff : null;
  const shownRound = jumpOff ?? selected?.round1 ?? null;
  const course = c.fences.filter((f) => !jumpOff || f.inJumpOff);
  const clear = c.standings.filter((s) => s.round1?.penalties === 0).length;
  const ridden = c.standings.filter((s) => s.round1).length;
  const href = (q: JumpingQuery) => ({
    pathname: `/events/${slug}`,
    query: Object.fromEntries(
      Object.entries({ tab: 'results', ...q }).filter(([, v]) => v !== undefined),
    ),
  });
  const keep = { view: query.view, entry: selected?.entry.id };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[14.5px] text-muted-foreground">
          <li>
            <span
              className={cn(
                'rounded-sm px-2 py-1 text-[13.5px] font-bold',
                c.status === 'CLOSED' && 'bg-foreground text-background',
                c.status === 'LIVE' && 'bg-live text-white',
                c.status === 'SCHEDULED' && 'border',
              )}
            >
              {t(`status.${c.status}`)}
            </span>
          </li>
          <li>
            {t('course', { fences: c.fences.length })}
            {c.timeAllowedS !== null && <> · {t('timeAllowed', { s: c.timeAllowedS })}</>}
          </li>
          {c.jumpOffTimeAllowedS !== null && (
            <li>
              {t('jumpOffCourse', {
                fences: c.fences.filter((f) => f.inJumpOff).length,
                s: c.jumpOffTimeAllowedS,
              })}
            </li>
          )}
        </ul>
        {ridden > 0 && (
          <p className="grid sm:text-end">
            <small className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase">
              {t('clearInRound1')}
            </small>
            <strong className="font-heading text-[26px] tabular-nums">
              <bdi dir="ltr">
                {clear} / {ridden}
              </bdi>
            </strong>
          </p>
        )}
      </div>

      <nav aria-label={t('views')} className="flex gap-1">
        {(['results', 'order'] as const).map((v) => {
          const current = v === 'order' ? order : !order;
          return (
            <Link
              key={v}
              href={href({ ...keep, view: v === 'order' ? 'order' : undefined })}
              scroll={false}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'border-b-2 border-transparent px-3 py-1.5 text-sm font-bold text-muted-foreground hover:text-foreground',
                current && 'border-live text-foreground',
              )}
            >
              {t(v === 'order' ? 'startOrder' : 'results')}
            </Link>
          );
        })}
      </nav>

      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="relative min-w-0 overflow-x-auto rounded-[10px] border bg-card">
          <table className="w-full min-w-[520px] border-collapse text-[15px]">
            <caption className="sr-only">
              {t(order ? 'orderTable' : 'resultsTable', { competition: c.class })}
            </caption>
            <thead>
              <tr>
                <th className={cn(th, num, 'w-16')}>{order ? '#' : t('pos')}</th>
                <th className={th}>{t('horseRider')}</th>
                <th className={cn(th, num)}>{t('round1')}</th>
                <th className={cn(th, num)}>{t('jumpOff')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const chosen = s.entry.id === selected?.entry.id;
                return (
                  <tr key={s.entry.id} className={cn(chosen && 'bg-selected')}>
                    <td
                      className={cn(
                        td,
                        num,
                        'font-heading text-[18px] font-bold',
                        !order && s.position === 1 && 'text-gold-text dark:text-gold',
                      )}
                    >
                      {(order ? s.startOrder : s.position) ?? '—'}
                    </td>
                    <td className={td}>
                      <Link
                        href={href({ view: query.view, entry: s.entry.id, round: query.round })}
                        scroll={false}
                        aria-current={chosen ? 'true' : undefined}
                        className="block font-semibold hover:underline aria-[current]:underline"
                      >
                        {s.entry.horse.name[locale]}
                      </Link>
                      <span className="text-[13.5px] text-muted-foreground">
                        {s.entry.bib !== null && <>{t('bib', { bib: s.entry.bib })} · </>}
                        {s.entry.rider.name[locale]}
                      </span>
                    </td>
                    <td className={cn(td, num)}>
                      <RoundCell round={s.round1} t={t} />
                    </td>
                    <td className={cn(td, num)}>
                      {s.jumpOff ? (
                        <RoundCell round={s.jumpOff} t={t} />
                      ) : (
                        <span className="text-[13px] text-muted-foreground">
                          {s.qualified ? t('toJumpOff') : s.round1 ? t('notQualified') : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t px-4 py-2.5 text-[12.5px] text-muted-foreground">{t('legend')}</p>
        </div>

        {selected && (
          <section
            aria-labelledby={`arena-${c.competitionId}`}
            className="grid min-w-0 gap-3 rounded-[10px] border bg-card xl:sticky xl:top-20"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 px-[18px] pt-3.5">
              <div>
                <h3 id={`arena-${c.competitionId}`} className="text-[20px] font-bold">
                  {selected.entry.horse.name[locale]}
                </h3>
                <p className="text-[13.5px] text-muted-foreground">
                  {selected.entry.rider.name[locale]}
                </p>
              </div>
              <RoundSwitch
                selected={selected}
                jumpOff={jumpOff !== null}
                href={(round) => href({ ...keep, round })}
                t={t}
              />
            </div>
            {c.fences.some((f) => f.x !== null) ? (
              <div className="px-[18px]">
                <ArenaPlan
                  arena={c.arena}
                  fences={c.fences}
                  onCourse={jumpOff ? course.map((f) => f.id) : undefined}
                  knocked={shownRound?.knocked}
                  label={t(jumpOff ? 'planJumpOff' : 'planRound1')}
                />
              </div>
            ) : (
              <p className="px-[18px] text-[14px] text-muted-foreground">{t('noPlan')}</p>
            )}
            <div className="grid gap-1.5 px-[18px] pb-4">
              <span className="text-[12.5px] font-bold tracking-wide text-ink-soft uppercase">
                {t('fenceByFence')}
              </span>
              <FenceStrip
                fences={course}
                knocked={shownRound?.knocked ?? []}
                label={t('strip')}
                knockedLabel={t('knocked')}
                clearLabel={t('clear')}
              />
              <p className="flex flex-wrap gap-x-4 pt-2 text-[14px]">
                <Link
                  href={`/horses/${selected.entry.horse.id}`}
                  className="font-semibold text-link hover:underline"
                >
                  {t('horseRecord')}
                </Link>
                <Link
                  href={`/riders/${selected.entry.rider.id}`}
                  className="font-semibold text-link hover:underline"
                >
                  {t('riderProfile')}
                </Link>
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<'jumping'>>>;

/** Penalties and time, or how the round ended. */
function RoundCell({ round, t }: { round: JumpingRound | null; t: T }) {
  if (!round) return <span className="text-muted-foreground">—</span>;
  if (round.outcome !== 'COMPLETED' || round.penalties === null) {
    return (
      <span className="text-[13.5px] font-semibold">
        {t(`outcome.${round.outcome}`)}
        {round.reason && (
          <span className="block font-normal text-muted-foreground">
            {t(`reason.${round.reason}`)}
          </span>
        )}
      </span>
    );
  }
  return (
    <>
      <span
        className={cn(
          'font-heading text-[18px] font-bold',
          round.penalties > 0 && 'text-live-text',
        )}
      >
        <span aria-hidden="true">{round.penalties}</span>
        <span className="sr-only">{t('penalties', { n: round.penalties })}</span>
      </span>{' '}
      <span className="text-muted-foreground">· {round.time?.toFixed(2)}</span>
      {round.timeFaults > 0 && (
        <span className="block text-[12px] text-muted-foreground">
          {t('timeFaults', { n: round.timeFaults })}
        </span>
      )}
    </>
  );
}

/** Round 1 or the jump-off on the plan; the jump-off only for a pair that rode it. */
function RoundSwitch({
  selected,
  jumpOff,
  href,
  t,
}: {
  selected: JumpingStanding;
  jumpOff: boolean;
  href: (round?: string) => ComponentProps<typeof Link>['href'];
  t: T;
}) {
  const item =
    'grid h-8 place-items-center rounded-[5px] px-3 text-[13.5px] font-bold text-muted-foreground';
  return (
    <div role="group" aria-label={t('round')} className="flex gap-1 rounded-md border p-1">
      <Link
        href={href(undefined)}
        scroll={false}
        aria-current={!jumpOff ? 'true' : undefined}
        className={cn(
          item,
          'hover:text-foreground',
          !jumpOff && 'bg-foreground text-background hover:text-background',
        )}
      >
        {t('round1')}
      </Link>
      {selected.jumpOff ? (
        <Link
          href={href('jump-off')}
          scroll={false}
          aria-current={jumpOff ? 'true' : undefined}
          className={cn(
            item,
            'hover:text-foreground',
            jumpOff && 'bg-foreground text-background hover:text-background',
          )}
        >
          {t('jumpOff')}
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(item, 'opacity-50')}>
          {t('jumpOff')}
        </span>
      )}
    </div>
  );
}
