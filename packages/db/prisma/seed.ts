// Seeds the design prototype's sample events. Venues and governorates are real; everything
// else is invented, so each event is marked isSample and the app labels it as sample data.
// Dates are stored as days from today, so the demo stays current: Tozeur is always live today.
// The prototype's riders, horses and clubs are seeded too, with the Tozeur ride's entries. They
// keep fixed ids, so re-seeding updates them in place (an organiser's entries may use them).
import { readFileSync } from 'node:fs';
import {
  createPrismaClient,
  nameKey,
  type Discipline,
  type EventStatus,
  type HorseBreed,
  type HorseColour,
  type HorseSex,
  type LocalizedText,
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

/** Today's date in Tunisia (UTC+1 all year), shifted by a number of days, at a Tunis time. */
function tunisTime(dayOffset: number, time: string) {
  const today = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
  const day = new Date(`${today}T${time}:00+01:00`);
  return new Date(day.getTime() + dayOffset * 24 * 60 * 60 * 1000);
}

const db = createPrismaClient();
try {
  await db.$transaction(async (tx) => {
    await tx.event.deleteMany({ where: { isSample: true } }); // their competitions and courses go too
    for (const { day, time, course, ...sample } of samples) {
      const event = await tx.event.create({
        data: { ...sample, startsAt: tunisTime(day, time), isSample: true },
      });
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
  });
  console.log(
    `Seeded ${samples.length} sample events, ${people.riders.length} riders and ${people.horses.length} horses.`,
  );
} finally {
  await db.$disconnect();
}
