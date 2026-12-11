import type { LocalizedText, Margin, Prisma, RaceOutcome } from '@galopia/db';
import { withNames } from '../entries/entries.js';
import type { Race, RaceResultInput, Runner } from './racing.schemas.js';

type Db = Prisma.TransactionClient;

/** How many lengths each margin counts for on the finishing ladder. */
const MARGIN_LENGTHS: Record<Exclude<Margin, 'LENGTHS'>, number> = {
  DEAD_HEAT: 0,
  NOSE: 0.05,
  SHORT_HEAD: 0.1,
  HEAD: 0.2,
  SHORT_NECK: 0.25,
  NECK: 0.3,
  DISTANCE: 30,
};
export const marginLengths = (margin: Margin | null, lengths: number | null) =>
  margin === null ? 0 : margin === 'LENGTHS' ? (lengths ?? 0) : MARGIN_LENGTHS[margin];

/** A run in a horse's form: its place, or a letter for how it didn't finish. */
const FORM_LETTERS: Record<Exclude<RaceOutcome, 'FINISHED' | 'NON_RUNNER'>, string> = {
  PULLED_UP: 'P',
  FELL: 'F',
  UNSEATED: 'U',
  BROUGHT_DOWN: 'B',
  REFUSED: 'R',
  DISQUALIFIED: 'D',
};

type Row = Prisma.RaceResultCreateManyInput;

/**
 * Checks a result and works out its positions: finishers in the order given, a dead heat sharing
 * the place of the horse in front. Returns the rows to store, or why the result doesn't stand.
 */
export function readResult(
  competitionId: string,
  entered: string[],
  { runners }: RaceResultInput,
): Row[] | string {
  const ids = runners.map((r) => r.entryId);
  if (
    ids.length !== entered.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !entered.includes(id))
  ) {
    return 'List every runner entered, once each';
  }
  const finishers = runners.filter((r) => r.outcome === 'FINISHED');
  const winner = finishers[0];
  if (winner && winner.time === undefined) return 'The winner’s time is needed';
  const rows: Row[] = [];
  let order = 0;
  for (const r of runners) {
    if (r.outcome !== 'FINISHED') {
      if (r.margin || r.lengths !== undefined || r.time !== undefined) {
        return 'Only finishers have a distance or a time';
      }
      rows.push({ competitionId, entryId: r.entryId, outcome: r.outcome });
      continue;
    }
    order += 1;
    if (order === 1 && r.margin) return 'The winner has no distance behind';
    if (order > 1 && !r.margin) return 'Each finisher after the winner needs a distance';
    if ((r.margin === 'LENGTHS') !== (r.lengths !== undefined)) {
      return 'A distance in lengths needs its lengths, and only then';
    }
    if (r.time !== undefined && r.time < winner!.time!)
      return 'No time is faster than the winner’s';
    const previous = rows.findLast((x) => x.outcome === 'FINISHED');
    rows.push({
      competitionId,
      entryId: r.entryId,
      outcome: 'FINISHED',
      finishOrder: order,
      position: r.margin === 'DEAD_HEAT' ? previous!.position : order,
      margin: r.margin ?? null,
      lengths: r.lengths ?? null,
      timeCs: r.time === undefined ? null : Math.round(r.time * 100),
    });
  }
  return rows;
}

export const withRace = {
  entries: {
    include: { ...withNames, raceResult: true },
    orderBy: [{ bib: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
  },
} satisfies Prisma.CompetitionInclude;
type RaceRow = Prisma.CompetitionGetPayload<{ include: typeof withRace }>;

/** A race with its card, result, and each horse's form from the races closed before it. */
export async function readRace(db: Db, competitionId: string): Promise<Race | null> {
  const c = await db.competition.findFirst({
    where: { id: competitionId, discipline: 'RACING' },
    include: withRace,
  });
  if (!c) return null;
  const earlier = await db.raceResult.findMany({
    where: {
      entry: { horseId: { in: c.entries.map((e) => e.horseId) } },
      outcome: { not: 'NON_RUNNER' },
      competition: { status: 'CLOSED', discipline: 'RACING', startsAt: { lt: c.startsAt } },
    },
    include: { entry: { select: { horseId: true } } },
    orderBy: { competition: { startsAt: 'desc' } },
  });
  return toRace(c, (horseId) =>
    earlier
      .filter((r) => r.entry.horseId === horseId)
      .slice(0, 4)
      .map((r) =>
        r.outcome === 'FINISHED' ? String(r.position) : FORM_LETTERS[r.outcome as 'FELL'],
      ),
  );
}

function toRace(c: RaceRow, form: (horseId: string) => string[]): Race {
  const finishers = c.entries
    .flatMap((e) => (e.raceResult?.finishOrder ? [e.raceResult] : []))
    .toSorted((a, b) => a.finishOrder! - b.finishOrder!);
  const behind = new Map<string, number>();
  let total = 0;
  for (const r of finishers) behind.set(r.entryId, (total += marginLengths(r.margin, r.lengths)));

  const runners: Runner[] = c.entries.map((e) => {
    const r = e.raceResult;
    return {
      entry: {
        id: e.id,
        bib: e.bib,
        status: e.status,
        rider: { id: e.rider.id, name: e.rider.name as LocalizedText },
        horse: { id: e.horse.id, name: e.horse.name as LocalizedText },
      },
      trainer: e.trainer,
      draw: e.draw,
      weightKg: e.weightKg,
      rating: e.rating,
      silks: e.silkColour
        ? {
            colour: e.silkColour,
            secondColour: e.silkSecondColour,
            pattern: e.silkPattern ?? 'PLAIN',
          }
        : null,
      form: form(e.horseId),
      result: r && {
        position: r.position,
        outcome: r.outcome,
        margin: r.margin,
        lengths: r.lengths,
        time: r.timeCs === null ? null : r.timeCs / 100,
        behind: behind.get(e.id) ?? null,
      },
    };
  });
  // In the finishing order once there's a result; those who didn't finish after, non-runners last.
  const rank = (x: Runner) =>
    !x.result
      ? 3_000
      : x.result.outcome === 'FINISHED'
        ? finishers.findIndex((r) => r.entryId === x.entry.id)
        : x.result.outcome === 'NON_RUNNER'
          ? 2_000
          : 1_000;
  return {
    competitionId: c.id,
    class: c.class,
    status: c.status,
    startsAt: c.startsAt.toISOString(),
    distanceM: c.distanceM,
    going: c.going,
    runners: finishers.length ? runners.toSorted((a, b) => rank(a) - rank(b)) : runners,
  };
}
