// Seeds the design prototype's sample events. Venues and governorates are real; everything
// else is invented, so each event is marked isSample and the app labels it as sample data.
// Dates are stored as days from today, so the demo stays current: Tozeur is always live today.
import { readFileSync } from 'node:fs';
import {
  createPrismaClient,
  type Discipline,
  type EventStatus,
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
};

const samples: SampleEvent[] = JSON.parse(
  readFileSync(new URL('./sample-events.json', import.meta.url), 'utf8'),
);

/** Today's date in Tunisia (UTC+1 all year), shifted by a number of days, at a Tunis time. */
function tunisTime(dayOffset: number, time: string) {
  const today = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
  const day = new Date(`${today}T${time}:00+01:00`);
  return new Date(day.getTime() + dayOffset * 24 * 60 * 60 * 1000);
}

const db = createPrismaClient();
try {
  await db.$transaction([
    db.event.deleteMany({ where: { isSample: true } }),
    db.event.createMany({
      data: samples.map(({ day, time, ...event }) => ({
        ...event,
        startsAt: tunisTime(day, time),
        isSample: true,
      })),
    }),
  ]);
  console.log(`Seeded ${samples.length} sample events.`);
} finally {
  await db.$disconnect();
}
