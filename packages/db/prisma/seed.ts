// Seeds the design prototype's sample events. Venues and governorates are real; everything
// else is invented, so each event is marked isSample and the app labels it as sample data.
// Dates are stored as days from today, so the demo stays current: Tozeur is always live today.
// The prototype's riders, horses and clubs are seeded too, with the Tozeur ride's entries. They
// keep fixed ids, so re-seeding updates them in place (an organiser's entries may use them).
// The past Kairouan ride is closed with its final results, and the Tozeur ride is part-way
// through: its records are timed back from when the seed runs, so it looks live just after.
import { readFileSync } from 'node:fs';
import {
  createPrismaClient,
  nameKey,
  type Discipline,
  type EventStatus,
  type FenceType,
  type Going,
  type Margin,
  type SilkPattern,
  type HorseBreed,
  type HorseColour,
  type HorseSex,
  type LocalizedText,
  type OutReason,
  type Prisma,
} from '../dist/src/index.js';

type SampleEvent = {
  slug: string;
  name: LocalizedText;
  venue: LocalizedText;
  governorate: string;
  discipline: Discipline;
  level: LocalizedText;
  detail: LocalizedText;
  day: number; // days from today
  time: string; // HH:MM in Tunis
  status: EventStatus;
  /** Endurance rides: their one competition and its loops as [km, rest minutes after it]. */
  course?: { class: string; distanceKm: number; loops: [number, number][] };
  /** Show-jumping classes: one closed class, its course and every pair's rounds. */
  jumping?: SampleJumping;
  /** Races: one race, its card and, once run, its result. */
  race?: SampleRace;
};

type SampleRace = {
  class: string;
  distanceM: number;
  going: Going;
  /** By bib: trainer, draw, weight (kg), rating, and silks as [colour, second colour, pattern]. */
  runners: Record<
    string,
    [
      trainer: string,
      draw: number,
      weightKg: number,
      rating: number,
      silks: [string, string, SilkPattern],
    ]
  >;
  /** In the finishing order: bib, position, margin behind the one in front, lengths, time (s). */
  result?: [
    bib: number,
    position: number,
    margin: Margin | null,
    lengths: number | null,
    time: number,
  ][];
};

type SampleJumping = {
  class: string;
  timeAllowedS: number;
  jumpOffTimeAllowedS: number;
  arena: [length: number, width: number];
  /** In the order jumped, placed in metres on the arena. */
  fences: [
    number: string,
    x: number,
    y: number,
    angle: number,
    type: FenceType,
    jumpOff: boolean,
  ][];
  /** By bib (the start order follows the bibs): round 1, then the jump-off if ridden. */
  rounds: Record<string, [time: number, knocked: string[]][]>;
  /** By bib: the final placing, checked against the API's ranking by the seed test. */
  places: Record<string, number>;
};

const samples: SampleEvent[] = JSON.parse(
  readFileSync(new URL('./sample-events.json', import.meta.url), 'utf8'),
);

type Profile = { key: string; id: string; name: LocalizedText; club: string };
type SamplePeople = {
  clubs: LocalizedText[];
  riders: (Profile & { licence: string; governorate: string; bornYear: number })[];
  horses: (Profile & {
    passport?: string;
    discipline: Discipline;
    breed: HorseBreed;
    sex: HorseSex;
    colour: HorseColour;
    bornYear: number;
    owner: LocalizedText;
    governorate: string;
  })[];
  /** By event slug: [bib, rider key, horse key] for its first competition. */
  entries: Record<string, [number, string, string][]>;
};

const people: SamplePeople = JSON.parse(
  readFileSync(new URL('./sample-entries.json', import.meta.url), 'utf8'),
);

/**
 * One horse at one gate: minutes ridden since the loop started (the start, or the end of the rest
 * before it), minutes to presentation (two if presented again) with the heart rate(s), and the
 * vets' reason if they put it out. Over the limit on the last presentation: out, metabolic.
 */
type Pass = [ride: number, recovery: number | number[], bpm: number | number[], out?: OutReason];
type SampleTiming = {
  timekeeper: { id: string; name: string; email: string };
  /** By event slug, for its first competition; passes by bib. */
  rides: Record<
    string,
    { closed?: boolean; startedMinutesAgo?: number; passes: Record<string, Pass[]> }
  >;
};

const timing: SampleTiming = JSON.parse(
  readFileSync(new URL('./sample-timing.json', import.meta.url), 'utf8'),
);

const MINUTE = 60_000;

/**
 * Gate records for a sample ride, as officials would have made them, and for a closed ride its
 * final results. Records after `now` are left out: a live ride stops where the clock is.
 */
async function seedTiming(tx: Prisma.TransactionClient, now: number) {
  const { timekeeper, rides } = timing;
  await tx.user.upsert({ where: { id: timekeeper.id }, update: {}, create: timekeeper });
  for (const [slug, ride] of Object.entries(rides)) {
    const competition = await tx.competition.findFirstOrThrow({
      where: { event: { slug } },
      orderBy: { position: 'asc' },
      include: {
        loops: { orderBy: { position: 'asc' } },
        gates: { orderBy: { distanceKm: 'asc' } },
        entries: true,
      },
    });
    const startedAt =
      ride.startedMinutesAgo === undefined
        ? competition.startsAt.getTime()
        : now - ride.startedMinutesAgo * MINUTE;
    const records: Prisma.GateRecordCreateManyInput[] = [];
    const finishers: { entryId: string; arrival: number; bib: number }[] = [];
    const results: Prisma.EnduranceResultCreateManyInput[] = [];

    for (const [bib, passes] of Object.entries(ride.passes)) {
      const entry = competition.entries.find((e) => e.bib === Number(bib))!;
      const record = (
        gateId: string,
        kind: Prisma.GateRecordCreateManyInput['kind'],
        at: number,
        extra: Partial<Prisma.GateRecordCreateManyInput> = {},
      ) =>
        records.push({
          id: crypto.randomUUID(),
          competitionId: competition.id,
          gateId,
          entryId: entry.id,
          kind,
          officialTime: new Date(at),
          deviceTime: new Date(at),
          receivedAt: new Date(at), // as if sent the moment it was taken
          clockOffsetMs: 0,
          recordedById: timekeeper.id,
          ...extra,
        });
      let loopStart = startedAt;
      let rideTime = 0; // ride time at each arrival: rests left out, recovery counted
      let out: OutReason | null = null;
      let arrival = 0;
      for (const [i, [rideMinutes, recovery, bpm, reason]] of passes.entries()) {
        const gate = competition.gates[i]!;
        arrival = loopStart + rideMinutes * MINUTE;
        rideTime += rideMinutes * MINUTE;
        record(gate.id, 'ARRIVAL', arrival);
        const recoveries = [recovery].flat();
        const rates = [bpm].flat();
        recoveries.forEach((r, j) => {
          record(gate.id, 'PRESENTATION', arrival + r * MINUTE);
          record(gate.id, 'HEART_RATE', arrival + r * MINUTE, { heartRate: rates[j] });
        });
        const presented = arrival + recoveries.at(-1)! * MINUTE;
        if (reason) {
          record(gate.id, 'RESULT', presented, { result: 'OUT', reason });
          out = reason;
        } else if (rates.at(-1)! > competition.heartRateLimit) {
          out = 'FTQ_ME'; // the rules put it out: no result recorded
        } else {
          record(gate.id, 'RESULT', presented, { result: 'PASS' });
        }
        if (out) break;
        if (gate.kind === 'VET_GATE') {
          const rest = competition.loops[i]!.restMinutes * MINUTE;
          record(gate.id, 'DEPARTURE', presented + rest);
          loopStart = presented + rest;
          rideTime += recoveries.at(-1)! * MINUTE;
        }
      }
      if (!ride.closed) continue;
      const reached = competition.gates[passes.length - 1]!;
      if (!out && reached.kind !== 'FINISH') throw new Error(`Bib ${bib} never finished`);
      if (!out) finishers.push({ entryId: entry.id, arrival, bib: Number(bib) });
      results.push({
        competitionId: competition.id,
        entryId: entry.id,
        outcome: out ? 'OUT' : 'FINISHED',
        reason: out,
        distanceKm: reached.distanceKm,
        rideTimeMs: rideTime,
        averageSpeedKmh: reached.distanceKm / (rideTime / 3_600_000),
      });
    }

    const kept = records.filter((r) => (r.officialTime as Date).getTime() <= now);
    await tx.gateRecord.createMany({ data: kept });
    // Finishers rank by their arrival at the finish, then by bib.
    finishers.sort((a, b) => a.arrival - b.arrival || a.bib - b.bib);
    for (const r of results) {
      const place = finishers.findIndex((f) => f.entryId === r.entryId);
      r.position = place === -1 ? null : place + 1;
    }
    const last = Math.max(...kept.map((r) => (r.officialTime as Date).getTime()));
    await tx.competition.update({
      where: { id: competition.id },
      data: {
        status: ride.closed ? 'CLOSED' : 'LIVE',
        startedAt: new Date(startedAt),
        closedAt: ride.closed ? new Date(last + 30 * MINUTE) : null,
      },
    });
    if (results.length) await tx.enduranceResult.createMany({ data: results });
  }
}

/** Today's date in Tunisia (UTC+1 all year), shifted by a number of days, at a Tunis time. */
/**
 * The rounds of each sample show-jumping class, with its final results: penalties under FEI
 * Table A (4 a fence down, 1 a second commenced over the time allowed) and the sample's places.
 */
async function seedJumping(tx: Prisma.TransactionClient) {
  for (const { slug, jumping } of samples) {
    if (!jumping) continue;
    const competition = await tx.competition.findFirstOrThrow({
      where: { event: { slug } },
      include: { fences: true, entries: { orderBy: { bib: 'asc' } } },
    });
    const fence = (number: string) => competition.fences.find((f) => f.number === number)!.id;
    for (const [order, entry] of competition.entries.entries()) {
      await tx.entry.update({ where: { id: entry.id }, data: { startOrder: order + 1 } });
      const rounds = jumping.rounds[String(entry.bib)] ?? [];
      for (const [i, [time, knocked]] of rounds.entries()) {
        await tx.jumpingRound.create({
          data: {
            competitionId: competition.id,
            entryId: entry.id,
            round: i === 0 ? 'ROUND_1' : 'JUMP_OFF',
            outcome: 'COMPLETED',
            knocked: knocked.map(fence),
            timeCs: Math.round(time * 100),
          },
        });
      }
      const [time, knocked] = rounds.at(-1)!;
      const allowed = rounds.length > 1 ? jumping.jumpOffTimeAllowedS : jumping.timeAllowedS;
      const timeCs = Math.round(time * 100);
      await tx.jumpingResult.create({
        data: {
          competitionId: competition.id,
          entryId: entry.id,
          position: jumping.places[String(entry.bib)] ?? null,
          outcome: 'COMPLETED',
          penalties: 4 * knocked.length + Math.max(0, Math.ceil((timeCs - allowed * 100) / 100)),
          timeCs,
          jumpOff: rounds.length > 1,
        },
      });
    }
  }
}

/** Each sample race's card and, for a race already run, its result. */
async function seedRacing(tx: Prisma.TransactionClient) {
  for (const { slug, race } of samples) {
    if (!race) continue;
    const competition = await tx.competition.findFirstOrThrow({
      where: { event: { slug } },
      include: { entries: true },
    });
    const entry = (bib: number) => competition.entries.find((e) => e.bib === bib)!;
    for (const [
      bib,
      [trainer, draw, weightKg, rating, [colour, second, pattern]],
    ] of Object.entries(race.runners)) {
      await tx.entry.update({
        where: { id: entry(Number(bib)).id },
        data: {
          trainer,
          draw,
          weightKg,
          rating,
          silkColour: colour,
          silkSecondColour: pattern === 'PLAIN' ? null : second,
          silkPattern: pattern,
        },
      });
    }
    for (const [order, [bib, position, margin, lengths, time]] of (race.result ?? []).entries()) {
      await tx.raceResult.create({
        data: {
          competitionId: competition.id,
          entryId: entry(bib).id,
          outcome: 'FINISHED',
          finishOrder: order + 1,
          position,
          margin,
          lengths,
          timeCs: Math.round(time * 100),
        },
      });
    }
  }
}

function tunisTime(dayOffset: number, time: string) {
  const today = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
  const day = new Date(`${today}T${time}:00+01:00`);
  return new Date(day.getTime() + dayOffset * 24 * 60 * 60 * 1000);
}

const db = createPrismaClient();
try {
  await db.$transaction(async (tx) => {
    // Gate records hold on to their competition, so they go first; then the events take their
    // competitions, courses, entries and results with them.
    await tx.gateRecord.deleteMany({ where: { competition: { event: { isSample: true } } } });
    await tx.event.deleteMany({ where: { isSample: true } });
    for (const { day, time, course, jumping, race, ...sample } of samples) {
      const event = await tx.event.create({
        data: { ...sample, startsAt: tunisTime(day, time), isSample: true },
      });
      if (race) {
        await tx.competition.create({
          data: {
            eventId: event.id,
            position: 0,
            discipline: 'RACING',
            class: race.class,
            startsAt: event.startsAt,
            distanceM: race.distanceM,
            going: race.going,
            ...(race.result && {
              status: 'CLOSED',
              startedAt: event.startsAt,
              closedAt: new Date(event.startsAt.getTime() + 20 * MINUTE),
            }),
          },
        });
      }
      if (jumping) {
        await tx.competition.create({
          data: {
            eventId: event.id,
            position: 0,
            discipline: 'SHOW_JUMPING',
            class: jumping.class,
            startsAt: event.startsAt,
            status: 'CLOSED',
            startedAt: event.startsAt,
            closedAt: new Date(event.startsAt.getTime() + 150 * MINUTE),
            timeAllowedS: jumping.timeAllowedS,
            jumpOffTimeAllowedS: jumping.jumpOffTimeAllowedS,
            arenaLengthM: jumping.arena[0],
            arenaWidthM: jumping.arena[1],
            fences: {
              create: jumping.fences.map(([number, x, y, angle, type, inJumpOff], position) => ({
                number,
                x,
                y,
                angle,
                type,
                inJumpOff,
                position,
              })),
            },
          },
        });
      }
      if (!course) continue;
      const competition = await tx.competition.create({
        data: {
          eventId: event.id,
          position: 0,
          discipline: 'ENDURANCE',
          class: course.class,
          distanceKm: course.distanceKm,
          startsAt: event.startsAt,
        },
      });
      let km = 0;
      for (const [position, [distanceKm, restMinutes]] of course.loops.entries()) {
        km += distanceKm;
        const loop = await tx.loop.create({
          data: { competitionId: competition.id, position, distanceKm, restMinutes },
        });
        await tx.gate.create({
          data: {
            competitionId: competition.id,
            loopId: loop.id,
            kind: position === course.loops.length - 1 ? 'FINISH' : 'VET_GATE',
            distanceKm: km,
          },
        });
      }
    }

    const clubIds = new Map<string, string>();
    for (const name of people.clubs) {
      const club = await tx.club.upsert({
        where: { nameKey: nameKey(name.en) },
        update: { name },
        create: { name, nameKey: nameKey(name.en), isSample: true },
      });
      clubIds.set(name.en, club.id);
    }
    const ids = { rider: new Map<string, string>(), horse: new Map<string, string>() };
    for (const { key, id, club, ...rider } of people.riders) {
      const data = { ...rider, nameKey: nameKey(rider.name.en), clubId: clubIds.get(club)! };
      await tx.rider.upsert({
        where: { id },
        update: data,
        create: { id, ...data, isSample: true },
      });
      ids.rider.set(key, id);
    }
    for (const { key, id, club, ...horse } of people.horses) {
      const data = { ...horse, nameKey: nameKey(horse.name.en), clubId: clubIds.get(club)! };
      await tx.horse.upsert({
        where: { id },
        update: data,
        create: { id, ...data, isSample: true },
      });
      ids.horse.set(key, id);
    }
    for (const [slug, entries] of Object.entries(people.entries)) {
      const competition = await tx.competition.findFirstOrThrow({
        where: { event: { slug } },
        orderBy: { position: 'asc' },
      });
      for (const [bib, rider, horse] of entries) {
        const riderId = ids.rider.get(rider)!;
        const { clubId } = await tx.rider.findUniqueOrThrow({ where: { id: riderId } });
        await tx.entry.create({
          data: {
            competitionId: competition.id,
            bib,
            riderId,
            horseId: ids.horse.get(horse)!,
            clubId,
          },
        });
      }
    }
    await seedTiming(tx, Date.now());
    await seedJumping(tx);
    await seedRacing(tx);
  });
  console.log(
    `Seeded ${samples.length} sample events, ${people.riders.length} riders and ${people.horses.length} horses.`,
  );
} finally {
  await db.$disconnect();
}
