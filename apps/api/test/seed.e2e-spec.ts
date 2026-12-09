import { execFileSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const seed = () =>
  execFileSync('pnpm', ['--filter', '@galopia/db', 'seed'], { env: process.env, stdio: 'pipe' });

/** A day in Tunisia (UTC+1), as YYYY-MM-DD, counted from today. */
const tunisDay = (offset: number) =>
  new Date(Date.now() + 60 * 60 * 1000 + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

type Listed = {
  slug: string;
  isSample: boolean;
  status: string;
  startsAt: string;
  name: { ar: string };
};

describe('pnpm --filter @galopia/db seed', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const db = testDb();
    await resetDatabase(db);
    await db.$disconnect();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('adds the prototype sample events around today, labelled as samples, and re-seeding replaces them', async () => {
    seed();
    seed();

    const { body } = await request(app.getHttpServer())
      .get('/events')
      .query({ from: tunisDay(-60), to: tunisDay(90) })
      .expect(200);
    const events = body as Listed[];

    expect(events.map((e) => e.slug).sort()).toEqual([
      'automne',
      'carthage',
      'douz',
      'hammamet',
      'hiver',
      'kairouan',
      'kairouan-nov',
      'ksar-gp',
      'monastir',
      'soukra',
      'sousse',
      'tozeur',
    ]);
    expect(events.every((e) => e.isSample)).toBe(true);

    const tozeur = events.find((e) => e.slug === 'tozeur')!;
    expect(tozeur.status).toBe('LIVE');
    expect(tozeur.name.ar).toBe('تحمّل صحراء توزر');
    expect(tozeur.startsAt).toBe(`${tunisDay(0)}T06:00:00.000Z`); // 07:00 in Tunis, today
  });

  it('gives the sample endurance rides their courses: Tozeur is the prototype’s 40 + 30 + 30 + 20 km', async () => {
    seed();
    const { body } = await request(app.getHttpServer()).get('/events/tozeur').expect(200);
    expect(body.competitions).toHaveLength(1);
    const [ride] = body.competitions;
    expect(ride).toMatchObject({ discipline: 'ENDURANCE', class: 'CEI 2*', distanceKm: 120 });
    expect(
      ride.course.loops.map((l: { toKm: number; restMinutes: number }) => [l.toKm, l.restMinutes]),
    ).toEqual([
      [40, 40],
      [70, 40],
      [100, 30],
      [120, 0],
    ]);
    expect(ride.course.gates.map((g: { kind: string }) => g.kind)).toEqual([
      'VET_GATE',
      'VET_GATE',
      'VET_GATE',
      'FINISH',
    ]);

    for (const slug of ['douz', 'kairouan', 'kairouan-nov']) {
      const { body: event } = await request(app.getHttpServer()).get(`/events/${slug}`).expect(200);
      const course = event.competitions[0].course;
      expect(course.loops.at(-1).toKm, slug).toBe(event.competitions[0].distanceKm);
    }
  });
});
