import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const db = testDb();
let app: INestApplication;
const api = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

type Round = {
  outcome: string;
  reason: string | null;
  knocked: string[];
  disobediences: number;
  time: number | null;
  timeFaults: number;
  penalties: number | null;
};
type Standing = {
  position: number | null;
  startOrder: number | null;
  qualified: boolean;
  entry: { id: string; bib: number; horse: { name: { en: string } } };
  round1: Round | null;
  jumpOff: Round | null;
};

/** The course of the tests' class: 13 fences, 7 of them in the jump-off. */
const FENCES = ['1', '2', '3', '4', '5', '6', '7', '8', '9a', '9b', '10', '11', '12'];
const JUMP_OFF = ['1', '3', '4', '5', '8', '10', '12'];

/** A show-jumping class with horses A to H, its organiser signed in. */
async function showJumpingClass({ start = true } = {}) {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const as = organiser.cookie;
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', as)
    .send({
      name: { en: 'Soukra Grand Prix', fr: 'Grand Prix de Soukra', ar: 'الجائزة الكبرى بالسكرة' },
      venue: { en: 'La Soukra', fr: 'La Soukra', ar: 'السكرة' },
      governorate: 'ariana',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'SHOW_JUMPING', class: 'CSN 3* 1.40 m', startsAt: `${day(30)}T14:00` },
      ],
    })
    .expect(201);
  const competitionId: string = event.competitions[0].id;
  const base = `/organiser/events/${event.id}/competitions/${competitionId}`;
  const arenaInput = {
    timeAllowedS: 82,
    jumpOffTimeAllowedS: 50,
    arenaLengthM: 80,
    arenaWidthM: 60,
  };
  const { body: arena } = await api()
    .put(`${base}/arena`)
    .set('Cookie', as)
    .send({
      ...arenaInput,
      fences: FENCES.map((number, i) => ({
        number,
        type: number === '5' ? 'WATER' : i % 2 ? 'OXER' : 'VERTICAL',
        inJumpOff: JUMP_OFF.includes(number),
        x: 10 + i * 4,
        y: 30,
        angle: 0,
      })),
    })
    .expect(200);
  const fence = (number: string) =>
    (arena.fences as { id: string; number: string }[]).find((f) => f.number === number)!.id;
  const horses: Record<string, string> = {};
  for (const [i, letter] of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].entries()) {
    const { body } = await api()
      .post(`${base}/entries`)
      .set('Cookie', as)
      .send({
        bib: i + 1,
        rider: { name: `Rider ${letter}` },
        horse: { name: `Horse ${letter}` },
        club: null,
      })
      .expect(201);
    horses[letter] = body.id;
  }
  if (start) await api().post(`${base}/start`).set('Cookie', as).expect(200);
  const round = (letter: string, which: 'round-1' | 'jump-off', body: object) =>
    api().put(`${base}/jumping/${horses[letter]}/${which}`).set('Cookie', as).send(body);
  const clear = (time: number, knocked: string[] = [], disobediences = 0) => ({
    outcome: 'COMPLETED',
    knocked: knocked.map(fence),
    disobediences,
    time,
  });
  const view = async () =>
    (await api().get(`/competitions/${competitionId}/jumping`).expect(200)).body;
  const byHorse = async () =>
    Object.fromEntries(
      ((await view()).standings as Standing[]).map((s) => [s.entry.horse.name.en.slice(-1), s]),
    ) as Record<string, Standing>;
  return {
    as,
    base,
    event,
    competitionId,
    arena,
    arenaInput,
    fence,
    horses,
    round,
    clear,
    view,
    byHorse,
  };
}

describe('the course', () => {
  it('an organiser sets the fences in order, those in the jump-off, and where they stand', async () => {
    const c = await showJumpingClass({ start: false });
    const view = await c.view();
    expect(view).toMatchObject({
      status: 'SCHEDULED',
      timeAllowedS: 82,
      jumpOffTimeAllowedS: 50,
      arena: { lengthM: 80, widthM: 60 },
    });
    expect(view.fences.map((f: { number: string }) => f.number)).toEqual(FENCES);
    expect(view.fences[4]).toMatchObject({ number: '5', type: 'WATER', inJumpOff: true, x: 26 });

    // Saved again with their ids, fences keep them; a plan can leave a fence unplaced.
    const kept = view.fences.map((f: object) => ({ ...f, x: null, y: null }));
    const { body: again } = await api()
      .put(`${c.base}/arena`)
      .set('Cookie', c.as)
      .send({ ...c.arenaInput, fences: kept.slice(0, 12) })
      .expect(200);
    expect(again.fences.map((f: { id: string }) => f.id)).toEqual(
      view.fences.slice(0, 12).map((f: { id: string }) => f.id),
    );
    expect(again.fences[0]).toMatchObject({ x: null, y: null });
    // Two fences can't share a number.
    await api()
      .put(`${c.base}/arena`)
      .set('Cookie', c.as)
      .send({ ...c.arenaInput, fences: [kept[0], { ...kept[1], id: undefined, number: '1' }] })
      .expect(400);

    // Only show-jumping classes have an arena.
    const endurance = await api()
      .post('/organiser/events')
      .set('Cookie', c.as)
      .send({
        ...c.event,
        competitions: [
          { discipline: 'ENDURANCE', class: 'CEN', distanceKm: 40, startsAt: `${day(30)}T07:00` },
        ],
      })
      .expect(201);
    await api()
      .put(
        `/organiser/events/${endurance.body.id}/competitions/${endurance.body.competitions[0].id}/arena`,
      )
      .set('Cookie', c.as)
      .send(c.arenaInput)
      .expect(400);
  });

  it('the start order is drawn and adjusted, every horse once', async () => {
    const c = await showJumpingClass({ start: false });
    const order = ['C', 'A', 'H', 'B', 'G', 'D', 'F', 'E'];
    await api()
      .put(`${c.base}/start-order`)
      .set('Cookie', c.as)
      .send({ entryIds: order.map((l) => c.horses[l]) })
      .expect(200);
    const standings = (await c.view()).standings as Standing[];
    // Before anything is ridden, the class lists in start order.
    expect(standings.map((s) => s.entry.horse.name.en.slice(-1))).toEqual(order);
    expect(standings.map((s) => s.startOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    await api()
      .put(`${c.base}/start-order`)
      .set('Cookie', c.as)
      .send({ entryIds: order.slice(1).map((l) => c.horses[l]) })
      .expect(400);
  });
});

describe('results', () => {
  it('round 1 and the jump-off rank the class by the FEI rules', async () => {
    const c = await showJumpingClass();
    // Four clear rounds; time faults are one per second commenced over the 82 s allowed.
    await c.round('A', 'round-1', c.clear(78.42)).expect(200);
    await c.round('B', 'round-1', c.clear(79.1)).expect(200);
    await c.round('C', 'round-1', c.clear(80.55)).expect(200);
    await c.round('G', 'round-1', c.clear(81.02)).expect(200);
    await c.round('D', 'round-1', c.clear(77.8, ['9b'])).expect(200);
    await c.round('H', 'round-1', c.clear(77.8, ['4'])).expect(200);
    const { body: e } = await c.round('E', 'round-1', c.clear(83.4, [], 1)).expect(200);
    expect(e).toMatchObject({ timeFaults: 2, penalties: 6, time: 83.4 });
    await c.round('F', 'round-1', { outcome: 'ELIMINATED', reason: 'FALL' }).expect(200);

    // The clear rounds go to the jump-off; the rest are placed after them.
    let s = await c.byHorse();
    expect(['A', 'B', 'C', 'G'].map((l) => s[l]!.qualified)).toEqual([true, true, true, true]);
    expect(s.D).toMatchObject({ qualified: false, position: 5 });
    expect(s.H!.position).toBe(5); // equal penalties and time: equal place
    expect(s.E!.position).toBe(7);
    expect(s.F).toMatchObject({
      position: null,
      round1: { outcome: 'ELIMINATED', reason: 'FALL' },
    });
    expect(s.A!.position).toBeNull(); // still to jump off

    // Only those in the jump-off ride it, over its fences.
    await c.round('D', 'jump-off', c.clear(40)).expect(400);
    await c.round('A', 'jump-off', c.clear(40, ['2'])).expect(400);
    await c.round('A', 'jump-off', { ...c.clear(40), knocked: [crypto.randomUUID()] }).expect(400);

    await c.round('A', 'jump-off', c.clear(39.87)).expect(200);
    await c.round('C', 'jump-off', c.clear(38.66, ['5'])).expect(200);
    await c.round('B', 'jump-off', { outcome: 'RETIRED' }).expect(200);
    await c.round('G', 'jump-off', c.clear(101)).expect(200); // over twice the 50 s allowed
    s = await c.byHorse();
    expect(s.A).toMatchObject({ position: 1, jumpOff: { penalties: 0, time: 39.87 } });
    expect(s.C).toMatchObject({ position: 2, jumpOff: { penalties: 4 } });
    // Retired or eliminated in the jump-off: equal last of those who jumped off.
    expect(s.B!.position).toBe(3);
    expect(s.G).toMatchObject({
      position: 3,
      jumpOff: { outcome: 'ELIMINATED', reason: 'TIME_LIMIT' },
    });
    expect(s.D!.position).toBe(5);
    expect((await c.view()).standings.map((x: Standing) => x.position)).toEqual([
      1,
      2,
      3,
      3,
      5,
      5,
      7,
      null,
    ]);

    // Results are entered while the class is live.
    const waiting = await showJumpingClass({ start: false });
    await waiting.round('A', 'round-1', waiting.clear(78)).expect(409);
  });

  it('correcting a round replaces it and is logged; closing freezes the results, reopening withdraws them', async () => {
    const c = await showJumpingClass();
    await c.round('A', 'round-1', c.clear(78.42)).expect(200);
    await c.round('B', 'round-1', c.clear(83.4, ['7'])).expect(200);
    await c.round('C', 'round-1', c.clear(80, ['2'])).expect(200);
    // B's time was 82.80: one time fault, not two.
    await c.round('B', 'round-1', c.clear(82.8, ['7'])).expect(200);
    expect((await c.byHorse()).B).toMatchObject({ round1: { timeFaults: 1, penalties: 5 } });
    // A round entered for the wrong horse is taken back.
    await c.round('D', 'round-1', c.clear(90)).expect(200);
    await api().delete(`${c.base}/jumping/${c.horses.D}/round-1`).set('Cookie', c.as).expect(204);
    expect((await c.byHorse()).D!.round1).toBeNull();

    const {
      body: { items: changes },
    } = await api().get(`/organiser/events/${c.event.id}/changes`).set('Cookie', c.as).expect(200);
    const rounds = changes.filter((x: { subject: string }) => x.subject === 'JUMPING_ROUND');
    expect(rounds.map((x: { action: string }) => x.action)).toEqual([
      'DELETED',
      'CREATED',
      'UPDATED',
      'CREATED',
      'CREATED',
      'CREATED',
    ]);
    expect(rounds[2]).toMatchObject({ before: { time: 83.4 }, after: { time: 82.8 } });

    await api().post(`${c.base}/close`).set('Cookie', c.as).expect(200);
    await c.round('A', 'round-1', c.clear(70)).expect(409);
    const results = await db.jumpingResult.findMany({
      where: { competitionId: c.competitionId },
      orderBy: { position: 'asc' },
    });
    expect(results.map((r) => [r.entryId, r.position, r.penalties])).toEqual([
      [c.horses.A, 1, 0],
      [c.horses.C, 2, 4],
      [c.horses.B, 3, 5],
    ]);
    // Placings show on the horse's history.
    const horse = await db.entry.findUniqueOrThrow({ where: { id: c.horses.A } });
    const { body: profile } = await api().get(`/horses/${horse.horseId}`).expect(200);
    expect(profile.history[0]).toMatchObject({
      jumping: { position: 1, penalties: 0, jumpOff: false },
    });

    const admin = await account(app, db, 'Amel Admin', 'fan,admin');
    await api()
      .post(`/admin/competitions/${c.competitionId}/reopen`)
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(await db.jumpingResult.count({ where: { competitionId: c.competitionId } })).toBe(0);
  });
});
