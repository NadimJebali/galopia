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

  it('closes the past Kairouan ride with final results that its records bear out', async () => {
    seed();
    seed(); // re-seeding replaces the records too
    const server = request(app.getHttpServer());
    const { body: event } = await server.get('/events/kairouan-nov').expect(200);
    const [ride] = event.competitions;
    expect(ride.status).toBe('CLOSED');
    const { body: standings } = await server.get(`/competitions/${ride.id}/standings`).expect(200);
    expect(standings.status).toBe('CLOSED');
    // Last updated during the ride, not when the seed ran.
    expect(Date.parse(standings.updatedAt)).toBeLessThan(Date.parse(standings.closedAt));

    // The stored results are what the timing engine makes of the seeded records.
    const db = testDb();
    const results = await db.enduranceResult.findMany({ where: { competitionId: ride.id } });
    await db.$disconnect();
    const byEntry = new Map(results.map((r) => [r.entryId, r]));
    type Row = {
      entry: { id: string; horse: { name: { en: string } } };
      state: string;
      position: number | null;
      reason: string | null;
      rideTimeMs: number | null;
    };
    const rows = standings.standings as Row[];
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      const stored = byEntry.get(row.entry.id);
      expect(stored, row.entry.horse.name.en).toMatchObject({
        outcome: row.state,
        position: row.position,
        reason: row.reason,
        rideTimeMs: row.rideTimeMs,
      });
    }
    expect(rows.filter((r) => r.state === 'FINISHED').length).toBeGreaterThanOrEqual(5);
    expect(rows.filter((r) => r.state === 'OUT').map((r) => r.reason)).toEqual(
      expect.arrayContaining(['FTQ_GA', 'FTQ_ME']),
    );

    // The calendar names the winner, and the winner's profile shows the placing.
    const { body: listed } = await server
      .get('/events')
      .query({ from: tunisDay(-60), to: tunisDay(0) })
      .expect(200);
    const winner = rows.find((r) => r.position === 1)!;
    expect(listed.find((e: Listed) => e.slug === 'kairouan-nov').winner.horse.en).toBe(
      winner.entry.horse.name.en,
    );
  });

  it('closes the La Soukra Grand Prix with the prototype’s eight starters, placed by the FEI rules', async () => {
    seed();
    const server = request(app.getHttpServer());
    const { body: event } = await server.get('/events/soukra').expect(200);
    const [grandPrix] = event.competitions;
    expect(grandPrix).toMatchObject({ discipline: 'SHOW_JUMPING', status: 'CLOSED' });
    const { body: jumping } = await server.get(`/competitions/${grandPrix.id}/jumping`).expect(200);
    expect(jumping).toMatchObject({ timeAllowedS: 82, jumpOffTimeAllowedS: 50 });
    expect(jumping.fences).toHaveLength(13);
    expect(jumping.fences.filter((f: { inJumpOff: boolean }) => f.inJumpOff)).toHaveLength(7);
    type Row = {
      position: number | null;
      entry: { id: string; horse: { name: { en: string } } };
      round1: { penalties: number; timeFaults: number };
    };
    const rows = jumping.standings as Row[];
    expect(rows.map((r) => [r.position, r.entry.horse.name.en])).toEqual([
      [1, 'Zitouna'],
      [2, 'Elissa'],
      [3, 'Kahena'],
      [4, 'Jugurtha'],
      [5, 'Nejma'],
      [6, 'Hannibal'],
      [7, 'Sahbi'],
      [8, 'Warda'],
    ]);
    // Sahbi: a fence down and 0.80 s over the time allowed, so one time penalty.
    expect(rows[6]!.round1).toMatchObject({ penalties: 5, timeFaults: 1 });

    // The stored results are what the ranking makes of the seeded rounds.
    const db = testDb();
    const results = await db.jumpingResult.findMany({ where: { competitionId: grandPrix.id } });
    await db.$disconnect();
    expect(results).toHaveLength(8);
    for (const row of rows) {
      expect(results.find((r) => r.entryId === row.entry.id)?.position).toBe(row.position);
    }
    const { body: listed } = await server
      .get('/events')
      .query({ from: tunisDay(-60), to: tunisDay(0) })
      .expect(200);
    expect(listed.find((e: Listed) => e.slug === 'soukra').winner.horse.en).toBe('Zitouna');
  });

  it('closes the Prix d’Automne with the prototype’s result, and puts the Prix de Carthage card up with the form it gave', async () => {
    seed();
    const server = request(app.getHttpServer());
    type Runner = {
      entry: { horse: { name: { en: string } }; rider: { name: { en: string } } };
      draw: number | null;
      weightKg: number | null;
      rating: number | null;
      trainer: string | null;
      silks: { pattern: string } | null;
      form: string[];
      result: { position: number; margin: string | null; lengths: number | null; time: number };
    };
    const race = async (slug: string) => {
      const { body: event } = await server.get(`/events/${slug}`).expect(200);
      const [competition] = event.competitions;
      return (await server.get(`/competitions/${competition.id}/race`).expect(200)).body;
    };

    const automne = await race('automne');
    expect(automne).toMatchObject({ status: 'CLOSED', distanceM: 2000 });
    expect(
      (automne.runners as Runner[]).map((r) => [
        r.result.position,
        r.entry.horse.name.en,
        r.result.margin,
        r.result.lengths,
        r.result.time,
      ]),
    ).toEqual([
      [1, 'Antar', null, null, 134.6],
      [2, 'Saqr', 'LENGTHS', 0.75, 134.7],
      [3, 'Shams', 'LENGTHS', 2, 134.9],
      [4, 'Mabrouk', 'LENGTHS', 1.5, 135.2],
      [5, 'Fajr', 'NECK', null, 135.3],
      [6, 'Dhahab', 'LENGTHS', 3, 135.8],
    ]);
    const { body: listed } = await server
      .get('/events')
      .query({ from: tunisDay(-60), to: tunisDay(0) })
      .expect(200);
    expect(listed.find((e: Listed) => e.slug === 'automne').winner.horse.en).toBe('Antar');

    const carthage = await race('carthage');
    expect(carthage).toMatchObject({ status: 'SCHEDULED', distanceM: 1600, going: 'GOOD_TO_FIRM' });
    const runners = carthage.runners as Runner[];
    expect(runners).toHaveLength(10);
    expect(runners[0]).toMatchObject({
      entry: { horse: { name: { en: 'Antar' } }, rider: { name: { en: 'Fares Hamdi' } } },
      trainer: 'Mounir Bey',
      draw: 6,
      weightKg: 58,
      rating: 92,
      silks: { pattern: 'HOOP' },
      form: ['1'],
    });
    const form = Object.fromEntries(runners.map((r) => [r.entry.horse.name.en, r.form]));
    expect(form).toMatchObject({ Saqr: ['2'], Mabrouk: ['4'], Dhahab: ['6'], Wassim: [] });
  });

  it('puts the live Tozeur ride part-way through, timed from when the seed runs', async () => {
    const before = Date.now();
    seed();
    const server = request(app.getHttpServer());
    const { body: event } = await server.get('/events/tozeur').expect(200);
    const { body: standings } = await server
      .get(`/competitions/${event.competitions[0].id}/standings`)
      .expect(200);
    expect(standings.status).toBe('LIVE');
    const startedAgo = before - Date.parse(standings.startedAt);
    expect(startedAgo).toBeGreaterThan(3 * 3_600_000);
    expect(startedAgo).toBeLessThan(6 * 3_600_000);

    type Row = {
      state: string;
      reason: string | null;
      gates: { arrival: string | null; reinspection: boolean }[];
    };
    const rows = standings.standings as Row[];
    const states = new Set(rows.map((r) => r.state));
    // Each rider's stable (club) comes with them, for the stable colours on the course track.
    const clubs = (standings.standings as { entry: { clubId: string | null } }[]).map(
      (r) => r.entry.clubId,
    );
    expect(clubs.every((id) => typeof id === 'string')).toBe(true);
    for (const state of ['RIDING', 'ON_HOLD', 'OUT']) expect(states, state).toContain(state);
    expect(rows.some((r) => r.gates.some((g) => g.reinspection))).toBe(true);
    // Nothing recorded after the seed ran.
    const arrivals = rows.flatMap((r) =>
      r.gates.flatMap((g) => (g.arrival ? [Date.parse(g.arrival)] : [])),
    );
    expect(Math.max(...arrivals)).toBeLessThanOrEqual(Date.now());
  });

  it('gives the sample horses and riders the prototype’s facts', async () => {
    seed();
    const server = request(app.getHttpServer());
    const { body: page } = await server.get('/horses').query({ limit: 100 }).expect(200);
    expect(page.total).toBe(27);
    const horses = page.items;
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
    expect(jumpers.total).toBe(8);
    const { body: riders } = await server.get('/riders').query({ limit: 100 }).expect(200);
    expect(riders.total).toBe(24);
    const yassine = riders.items.find(
      (r: { name: { en: string } }) => r.name.en === 'Yassine Ben Ammar',
    );
    expect((await server.get(`/riders/${yassine.id}`)).body).toMatchObject({
      licence: 'FTSE-04417',
      governorate: 'tozeur',
      bornYear: 1991,
    });
  });
});
