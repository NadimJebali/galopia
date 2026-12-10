import type { Competition, Gate, Loop } from '@galopia/db';
import { BadRequestException } from '@nestjs/common';
import { ENDURANCE_DEFAULTS } from './course.rules.js';
import type { Course, CourseInput } from './course.schemas.js';

export type CompetitionWithCourse = Competition & { loops: Loop[]; gates: Gate[] };
/** Prisma include for a competition's course, in order. */
export const withCourse = {
  loops: { orderBy: { position: 'asc' } },
  gates: { orderBy: { distanceKm: 'asc' } },
} as const;

/** Distances to 0.1 km: sums of decimals must not drift (30.1 + 9.9 is 40). */
const tenth = (km: number) => Math.round(km * 10) / 10;

/** Where each loop starts and ends, from the loop distances in order. */
export function loopEnds(distances: number[]) {
  let from = 0;
  return distances.map((d) => {
    const range = { fromKm: tenth(from), toKm: tenth(from + d) };
    from += d;
    return range;
  });
}

export function toCourse(c: CompetitionWithCourse): Course {
  const ends = loopEnds(c.loops.map((l) => l.distanceKm));
  const loopAt = (km: number) => {
    const i = ends.findIndex((e) => km <= e.toKm);
    return (i === -1 ? ends.length - 1 : i) + 1;
  };
  return {
    competitionId: c.id,
    distanceKm: c.distanceKm,
    rules: {
      heartRateLimit: c.heartRateLimit,
      presentationMinutes: c.presentationMinutes,
      finalPresentationMinutes: c.finalPresentationMinutes,
      maxSpeedKmh: c.maxSpeedKmh,
      timeLimitMinutes: c.timeLimitMinutes,
    },
    defaults: { ...ENDURANCE_DEFAULTS },
    loops: c.loops.map((l, i) => ({
      id: l.id,
      number: i + 1,
      distanceKm: l.distanceKm,
      ...ends[i]!,
      restMinutes: l.restMinutes,
    })),
    gates: c.gates.map((g) => ({
      id: g.id,
      kind: g.kind,
      distanceKm: g.distanceKm,
      loop: loopAt(g.distanceKm),
    })),
  };
}

/** The checks that need the competition: distance, loop ends and checkpoints. Throws 400. */
export function checkCourse(competition: Competition, input: CourseInput) {
  const fail = (message: string) => {
    throw new BadRequestException(message);
  };
  if (competition.discipline !== 'ENDURANCE') fail('Only endurance competitions have a course');
  if (competition.distanceKm === null) fail('Give the competition its distance before its course');

  const ends = loopEnds(input.loops.map((l) => l.distanceKm)).map((e) => e.toKm);
  const total = ends.at(-1)!;
  if (total !== tenth(competition.distanceKm!)) {
    fail(`The loops add up to ${total} km, but the competition is ${competition.distanceKm} km`);
  }
  if (input.loops.at(-1)!.restMinutes !== 0) fail('There is no compulsory rest after the finish');

  const seen = new Set<number>();
  for (const { distanceKm } of input.checkpoints) {
    const at = tenth(distanceKm);
    if (at >= total) fail(`A checkpoint at ${at} km is not before the finish at ${total} km`);
    if (ends.includes(at)) fail(`A checkpoint at ${at} km falls on a vet gate`);
    if (seen.has(at)) fail(`Two checkpoints are at ${at} km`);
    seen.add(at);
  }
}
