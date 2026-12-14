import type { LocalizedText, Prisma } from '@galopia/db';
import { toCourse, withCourse } from '../course/course.js';
import type { DatabaseService } from '../database/database.service.js';
import { withNames } from '../entries/entries.js';
import { computeStandings } from './engine.js';
import type { Standings } from './timing.schemas.js';

export const withTiming = {
  ...withCourse,
  entries: { where: { status: 'ENTERED' }, include: withNames },
  // Corrected and void records are kept, but only what counts makes the standings.
  records: { where: { void: false, supersededBy: { is: null } } },
} satisfies Prisma.CompetitionInclude;

export type Timed = Prisma.CompetitionGetPayload<{ include: typeof withTiming }>;

/** A competition's standings, and the next moment they would change with no new record. */
export type TimedStandings = { standings: Standings; nextChangeAt: Date | null };

/** An endurance competition's standings, read from the database; null if there is none. */
export async function readStandings(
  db: DatabaseService,
  competitionId: string,
): Promise<TimedStandings | null> {
  const competition = await db.client.competition.findFirst({
    where: { id: competitionId, discipline: 'ENDURANCE' },
    include: withTiming,
  });
  return competition && timedStandingsOf(competition);
}

/** A competition's standings from its records; once closed, as they stood at the close. */
export function standingsOf(competition: Timed): Standings {
  return timedStandingsOf(competition).standings;
}

function timedStandingsOf(competition: Timed): TimedStandings {
  const course = toCourse(competition);
  const entries = new Map(competition.entries.map((e) => [e.id, e]));
  // Rest follows vet gates only: the finish ends the ride.
  const gates = course.gates.map((g) => ({
    ...g,
    restMinutes: g.kind === 'VET_GATE' ? course.loops[g.loop - 1]!.restMinutes : 0,
  }));
  const { standings, nextChangeAt } = computeStandings({
    startedAt: competition.startedAt,
    now: competition.closedAt ?? new Date(),
    closed: competition.status === 'CLOSED',
    rules: competition,
    gates,
    entries: competition.entries,
    records: competition.records.filter((r) => entries.has(r.entryId)),
  });
  const latest = competition.records.reduce<Date | null>(
    (max, r) => (!max || r.receivedAt > max ? r.receivedAt : max),
    null,
  );
  return {
    // Once closed, the standings are final: nothing changes with time.
    nextChangeAt: competition.status === 'CLOSED' ? null : nextChangeAt,
    standings: {
      competitionId: competition.id,
      status: competition.status,
      startsAt: competition.startsAt.toISOString(),
      startedAt: competition.startedAt?.toISOString() ?? null,
      closedAt: competition.closedAt?.toISOString() ?? null,
      heartRateLimit: competition.heartRateLimit,
      presentationMinutes: competition.presentationMinutes,
      finalPresentationMinutes: competition.finalPresentationMinutes,
      serverTime: new Date().toISOString(),
      gates: gates.map(({ id, kind, distanceKm, loop, restMinutes }) => ({
        id,
        kind,
        distanceKm,
        loop,
        restMinutes,
      })),
      updatedAt: latest?.toISOString() ?? null,
      standings: standings.map(({ entryId, ...standing }) => {
        const e = entries.get(entryId)!;
        return {
          entry: {
            id: e.id,
            bib: e.bib,
            rider: { id: e.rider.id, name: e.rider.name as LocalizedText },
            horse: { id: e.horse.id, name: e.horse.name as LocalizedText },
            clubId: e.clubId,
          },
          ...standing,
        };
      }),
    },
  };
}
