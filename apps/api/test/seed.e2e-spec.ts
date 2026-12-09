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

  it('enters the prototype’s riders and horses in the Tozeur ride, and re-seeding keeps their profiles', async () => {
    seed();
    const entriesOf = async () =>
      (await request(app.getHttpServer()).get('/events/tozeur').expect(200)).body.competitions[0]
        .entries as {
        bib: number;
        rider: { id: string; name: { en: string; ar: string } };
        horse: { id: string; name: { en: string } };
        club: { en: string; ar: string } | null;
      }[];
    const entries = await entriesOf();
    expect(entries.map((e) => [e.bib, e.rider.name.en, e.horse.name.en])).toEqual([
      [3, 'Salma Gharbi', 'Layla Tozeur'],
      [7, 'Mariem Trabelsi', 'Zahrat El Jerid'],
      [9, 'Oussama Dridi', 'Faris Nefta'],
      [11, 'Rania Mejri', 'Ghazal'],
      [14, 'Yassine Ben Ammar', 'Rih El Janoub'],
      [18, 'Anis Belhaj', 'Sultan El Kef'],
      [22, 'Hichem Jaziri', 'Barq'],
      [25, 'Nour Chaabane', 'Nasim Douz'],
    ]);
    expect(entries[4]!.rider.name.ar).toBe('ياسين بن عمار');
    expect(entries[4]!.club).toEqual({
      en: 'Écurie Ben Ammar',
      fr: 'Écurie Ben Ammar',
      ar: 'إسطبل بن عمار',
    });

    seed();
    const again = await entriesOf();
    expect(again.map((e) => [e.rider.id, e.horse.id])).toEqual(
      entries.map((e) => [e.rider.id, e.horse.id]),
    );
  });

  it('gives the sample horses and riders the prototype’s facts', async () => {
    seed();
    const server = request(app.getHttpServer());
    const { body: horses } = await server.get('/horses').expect(200);
    expect(horses).toHaveLength(19);
    const rih = horses.find((h: { name: { en: string } }) => h.name.en === 'Rih El Janoub');
    const { body: profile } = await server.get(`/horses/${rih.id}`).expect(200);
    expect(profile).toMatchObject({
      discipline: 'ENDURANCE',
      breed: 'PUREBRED_ARABIAN',
      sex: 'GELDING',
      colour: 'GREY',
      bornYear: 2015,
      governorate: 'tozeur',
      owner: { en: 'Écurie Ben Ammar', ar: 'إسطبل بن عمار' },
      passport: 'TUN-E 10472',
      rider: { name: { en: 'Yassine Ben Ammar' } },
      isSample: true,
    });
    expect(profile.history[0].event.slug).toBe('tozeur');

    const { body: jumpers } = await server.get('/horses').query({ discipline: 'SHOW_JUMPING' });
    expect(jumpers).toHaveLength(7);
    const { body: riders } = await server.get('/riders').expect(200);
    expect(riders).toHaveLength(17);
    const yassine = riders.find((r: { name: { en: string } }) => r.name.en === 'Yassine Ben Ammar');
    expect((await server.get(`/riders/${yassine.id}`)).body).toMatchObject({
      licence: 'FTSE-04417',
      governorate: 'tozeur',
      bornYear: 1991,
    });
  });
});
