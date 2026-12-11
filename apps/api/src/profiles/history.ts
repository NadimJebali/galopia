import type { LocalizedText, Prisma } from '@galopia/db';
import type { HistoryItem } from './profiles.schemas.js';

/** Entries as a profile's history: most recent competition first. */
export const history = {
  orderBy: { competition: { startsAt: 'desc' } },
  include: {
    rider: { select: { id: true, name: true } },
    horse: { select: { id: true, name: true } },
    result: true,
    jumpingResult: true,
    raceResult: true,
    competition: {
      select: {
        id: true,
        discipline: true,
        class: true,
        distanceKm: true,
        startsAt: true,
        status: true,
        event: { select: { slug: true, name: true, isSample: true } },
      },
    },
  },
} satisfies Prisma.Horse$entriesArgs;

type Row = Prisma.EntryGetPayload<{ include: typeof history.include }>;

export function toHistoryItem({ competition: c, ...entry }: Row): HistoryItem {
  return {
    entryId: entry.id,
    event: { slug: c.event.slug, name: c.event.name as LocalizedText, isSample: c.event.isSample },
    competition: {
      id: c.id,
      discipline: c.discipline,
      class: c.class,
      distanceKm: c.distanceKm,
      startsAt: c.startsAt.toISOString(),
    },
    rider: { id: entry.rider.id, name: entry.rider.name as LocalizedText },
    horse: { id: entry.horse.id, name: entry.horse.name as LocalizedText },
    bib: entry.bib,
    status: entry.status,
    result: entry.result && {
      position: entry.result.position,
      outcome: entry.result.outcome,
      reason: entry.result.reason,
      distanceKm: entry.result.distanceKm,
      rideTimeMs: entry.result.rideTimeMs,
      averageSpeedKmh: entry.result.averageSpeedKmh,
    },
    jumping: entry.jumpingResult && {
      position: entry.jumpingResult.position,
      outcome: entry.jumpingResult.outcome,
      penalties: entry.jumpingResult.penalties,
      time: entry.jumpingResult.timeCs === null ? null : entry.jumpingResult.timeCs / 100,
      jumpOff: entry.jumpingResult.jumpOff,
    },
    // A race's result is entered as it is; it is final once the race is closed.
    race:
      entry.raceResult && c.status === 'CLOSED'
        ? {
            position: entry.raceResult.position,
            outcome: entry.raceResult.outcome,
            margin: entry.raceResult.margin,
            lengths: entry.raceResult.lengths,
            time: entry.raceResult.timeCs === null ? null : entry.raceResult.timeCs / 100,
          }
        : null,
  };
}
