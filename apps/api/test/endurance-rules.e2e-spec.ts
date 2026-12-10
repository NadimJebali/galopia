import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { smsInbox } from './support/phone.js';
import { at, minutes, rides } from './support/ride.js';

const db = testDb();
const inbox = smsInbox();
let app: INestApplication;
const api = () => request(app.getHttpServer());
const ride = rides(() => ({ app, db, inbox }));

/** A time a few minutes ago, for a horse whose presentation time isn't up yet. */
const ago = (n: number) => {
  const iso = new Date(Date.now() - minutes(n)).toISOString();
  return { officialTime: iso, deviceTime: iso };
};

beforeAll(async () => {
  app = await createTestApp({ sms: inbox.sms });
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('at a vet gate', () => {
  it('a horse over the heart-rate limit when its presentation time is up fails to qualify, metabolic', async () => {
    const r = await ride(); // limit 64 bpm, 15 minutes to present
    const vetGate = await r.official('VET_GATE');
    await vetGate
      .record([
        // A stays over the limit.
        r.rec('A', 'ARRIVAL', '09:00'),
        r.rec('A', 'PRESENTATION', '09:05'),
        r.rec('A', 'HEART_RATE', '09:05', { heartRate: 66 }),
        // B is over at first, and presented again in time under the limit.
        r.rec('B', 'ARRIVAL', '09:00'),
        r.rec('B', 'PRESENTATION', '09:05'),
        r.rec('B', 'HEART_RATE', '09:05', { heartRate: 66 }),
        ...r.presented('B', '09:12', 60),
        // C is over, but still has time to come down.
        r.rec('C', 'ARRIVAL', '', ago(6)),
        r.rec('C', 'PRESENTATION', '', ago(2)),
        r.rec('C', 'HEART_RATE', '', { ...ago(2), heartRate: 67 }),
      ])
      .expect(200);

    const { A, B, C } = r.byHorse(await r.standings());
    expect(A).toMatchObject({
      state: 'OUT',
      reason: 'FTQ_ME',
      outAtGateId: r.gate('VET_GATE'),
      position: null,
    });
    expect(B).toMatchObject({ state: 'ON_HOLD', position: 1, holdUntil: at('09:52') });
    expect(C).toMatchObject({ state: 'ON_HOLD', position: 2, holdUntil: null });
  });

  it('a horse presented late, or not at all, is disqualified for late presentation', async () => {
    const r = await ride();
    const vetGate = await r.official('VET_GATE');
    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:16', 52), // 16 minutes after arriving, though the vets passed it
        r.rec('B', 'ARRIVAL', '09:00'), // never presented
        r.rec('C', 'ARRIVAL', '', ago(3)), // still has time
      ])
      .expect(200);

    const { A, B, C } = r.byHorse(await r.standings());
    expect(A).toMatchObject({ state: 'OUT', reason: 'DSQ_LP' });
    expect(B).toMatchObject({ state: 'OUT', reason: 'DSQ_LP' });
    expect(C).toMatchObject({ state: 'ON_HOLD', position: 1 });
  });

  it('the vets can put a horse out with their own reason', async () => {
    const r = await ride();
    const vetGate = await r.official('VET_GATE');
    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        r.rec('A', 'PRESENTATION', '09:05'),
        r.rec('A', 'HEART_RATE', '09:05', { heartRate: 52 }),
        r.rec('A', 'RESULT', '09:06', { result: 'OUT', reason: 'FTQ_GA' }),
      ])
      .expect(200);
    expect(r.byHorse(await r.standings()).A).toMatchObject({ state: 'OUT', reason: 'FTQ_GA' });
  });
});

describe('presenting to the vets, as the FEI rules have it', () => {
  it('gives 15 minutes at a vet gate and 20 at the final inspection', async () => {
    const r = await ride({ checkpoints: [] }); // the final inspection's 20 minutes by default
    const { body: course } = await api()
      .get(`${r.organiser.base}/course`)
      .set('Cookie', r.organiser.as)
      .expect(200);
    expect(course.rules).toEqual({
      heartRateLimit: 64,
      presentationMinutes: 15,
      finalPresentationMinutes: 20,
      maxSpeedKmh: null,
      timeLimitMinutes: null,
    });
    const [vetGate, finish] = await Promise.all([r.official('VET_GATE'), r.official('FINISH')]);
    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:05', 55),
        r.rec('A', 'DEPARTURE', '09:45'),
        r.rec('B', 'ARRIVAL', '09:00'),
        ...r.presented('B', '09:18', 55), // 18 minutes: too late at a vet gate
      ])
      .expect(200);
    await finish
      .record([r.rec('A', 'ARRIVAL', '11:00'), ...r.presented('A', '11:18', 60)])
      .expect(200);

    const { A, B } = r.byHorse(await r.standings());
    expect(A).toMatchObject({ state: 'FINISHED', position: 1 });
    expect(B).toMatchObject({ state: 'OUT', reason: 'DSQ_LP', outAtGateId: r.gate('VET_GATE') });
  });

  it('allows one more presentation at a vet gate, and none at the final inspection', async () => {
    const r = await ride({ checkpoints: [] });
    const [vetGate, finish] = await Promise.all([r.official('VET_GATE'), r.official('FINISH')]);
    const { body } = await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        r.rec('A', 'PRESENTATION', '09:03'),
        r.rec('A', 'HEART_RATE', '09:03', { heartRate: 70 }),
        r.rec('A', 'PRESENTATION', '09:08'),
        r.rec('A', 'HEART_RATE', '09:08', { heartRate: 66 }),
        r.rec('A', 'PRESENTATION', '09:12'), // a third: refused
      ])
      .expect(200);
    expect(body.results.at(-1)).toMatchObject({ status: 'rejected', problem: 'presentationLimit' });

    await vetGate
      .record([
        r.rec('B', 'ARRIVAL', '09:00'),
        ...r.presented('B', '09:05', 55),
        r.rec('B', 'DEPARTURE', '09:45'),
      ])
      .expect(200);
    // At the final inspection, over the limit is final at once, with time still to spare.
    await finish
      .record([
        r.rec('B', 'ARRIVAL', '', ago(5)),
        r.rec('B', 'PRESENTATION', '', ago(3)),
        r.rec('B', 'HEART_RATE', '', { ...ago(3), heartRate: 66 }),
      ])
      .expect(200);
    const { body: again } = await finish
      .record([r.rec('B', 'PRESENTATION', '', ago(1))])
      .expect(200);
    expect(again.results[0]).toMatchObject({ status: 'rejected', problem: 'presentationLimit' });

    const { A, B } = r.byHorse(await r.standings());
    expect(A).toMatchObject({ state: 'OUT', reason: 'FTQ_ME' }); // still 66 when its time was up
    expect(B).toMatchObject({ state: 'OUT', reason: 'FTQ_ME', outAtGateId: r.gate('FINISH') });
  });

  it('flags a re-inspection for a horse that took more than 10 minutes to recover', async () => {
    const r = await ride({ checkpoints: [] });
    const vetGate = await r.official('VET_GATE');
    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:11', 58),
        r.rec('B', 'ARRIVAL', '09:00'),
        ...r.presented('B', '09:10', 58),
      ])
      .expect(200);
    const { A, B } = r.byHorse(await r.standings());
    expect(A.gates[0]).toMatchObject({ recoveryMs: minutes(11), reinspection: true });
    expect(B.gates[0]).toMatchObject({ recoveryMs: minutes(10), reinspection: false });
  });
});

describe('optional limits set by the organiser', () => {
  it('a loop ridden faster than the maximum speed fails to qualify for speed', async () => {
    const r = await ride({
      rules: { heartRateLimit: 64, presentationMinutes: 15, maxSpeedKmh: 16 },
    });
    const vetGate = await r.official('VET_GATE');
    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'), // 40 km in 2 hours: 20 km/h
        ...r.presented('A', '09:05', 55),
        r.rec('B', 'ARRIVAL', '09:40'), // 15 km/h
        ...r.presented('B', '09:45', 55),
      ])
      .expect(200);
    const { A, B } = r.byHorse(await r.standings());
    expect(A).toMatchObject({ state: 'OUT', reason: 'FTQ_SP', outAtGateId: r.gate('VET_GATE') });
    expect(B).toMatchObject({ state: 'ON_HOLD', position: 1 });
  });

  it('a horse over the time limit fails to qualify, out of time', async () => {
    const r = await ride({
      checkpoints: [],
      rules: { heartRateLimit: 64, presentationMinutes: 15, timeLimitMinutes: 250 },
    });
    const [vetGate, finish] = await Promise.all([r.official('VET_GATE'), r.official('FINISH')]);
    await vetGate
      .record(
        ['A', 'B'].flatMap((horse) => [
          r.rec(horse, 'ARRIVAL', '09:00'),
          ...r.presented(horse, '09:05', 55),
          r.rec(horse, 'DEPARTURE', '09:45'),
        ]),
      )
      .expect(200);
    await finish
      .record([
        r.rec('A', 'ARRIVAL', '11:56'), // 4:56 less 40 minutes' rest: 4:16
        ...r.presented('A', '12:00', 58),
        r.rec('B', 'ARRIVAL', '11:40'), // 4:00
        ...r.presented('B', '11:45', 58),
      ])
      .expect(200);
    const { A, B } = r.byHorse(await r.standings());
    expect(A).toMatchObject({ state: 'OUT', reason: 'FTQ_OT', outAtGateId: r.gate('FINISH') });
    expect(B).toMatchObject({ state: 'FINISHED', position: 1 });
  });
});

describe('compulsory rest', () => {
  it('runs from presentation for each loop’s own time, and stays out of the ride time', async () => {
    const r = await ride({
      loops: [
        { distanceKm: 30, restMinutes: 40 },
        { distanceKm: 30, restMinutes: 50 },
        { distanceKm: 20, restMinutes: 0 },
      ],
      checkpoints: [],
    });
    const [first, second, finish] = await Promise.all([
      r.official('VET_GATE'),
      r.official('VET_GATE:2'),
      r.official('FINISH'),
    ]);
    await first
      .record([
        r.rec('A', 'ARRIVAL', '08:30'),
        ...r.presented('A', '08:35', 55), // rest until 09:15
        r.rec('A', 'DEPARTURE', '09:20'), // five minutes late: that counts as riding
      ])
      .expect(200);
    await second
      .record([r.rec('A', 'ARRIVAL', '10:30'), ...r.presented('A', '10:33', 56)])
      .expect(200);

    expect(r.byHorse(await r.standings()).A).toMatchObject({
      state: 'ON_HOLD',
      holdUntil: at('11:23'), // 50 minutes after the second presentation
      distanceKm: 60,
      rideTimeMs: minutes(210 - 40), // 3:30 since the start, less the first rest
    });

    await second.record([r.rec('A', 'DEPARTURE', '11:23')]).expect(200);
    expect(r.byHorse(await r.standings()).A).toMatchObject({ state: 'RIDING' });

    await finish
      .record([r.rec('A', 'ARRIVAL', '12:30'), ...r.presented('A', '12:40', 58)])
      .expect(200);
    const { A } = r.byHorse(await r.standings());
    expect(A).toMatchObject({
      state: 'FINISHED',
      position: 1,
      rideTimeMs: minutes(330 - 40 - 50),
    });
    // Each loop's speed, from its start (the start, or the end of the last rest) to arrival.
    expect(A.gates.map((g) => g.speedKmh)).toEqual([20, 24, expect.closeTo(17.91, 2)]);
  });
});

describe('the finish', () => {
  it('ranks a horse as finished once it passes the final vet check', async () => {
    const r = await ride({ checkpoints: [] });
    const [vetGate, finish] = await Promise.all([r.official('VET_GATE'), r.official('FINISH')]);
    await vetGate
      .record(
        ['A', 'B', 'C'].flatMap((horse) => [
          r.rec(horse, 'ARRIVAL', '09:00'),
          ...r.presented(horse, '09:05', 55),
          r.rec(horse, 'DEPARTURE', '09:45'),
        ]),
      )
      .expect(200);
    await finish
      .record([
        r.rec('C', 'ARRIVAL', '11:30'),
        ...r.presented('C', '11:40', 60),
        r.rec('B', 'ARRIVAL', '11:10'),
        r.rec('B', 'PRESENTATION', '11:20'),
        r.rec('B', 'HEART_RATE', '11:20', { heartRate: 70 }),
        r.rec('A', 'ARRIVAL', '', ago(3)), // waiting for the vets
      ])
      .expect(200);

    const body = await r.standings();
    const { A, B, C } = r.byHorse(body);
    expect(C).toMatchObject({ state: 'FINISHED', position: 1, distanceKm: 80 });
    expect(A).toMatchObject({ state: 'ON_HOLD', position: 2, distanceKm: 80, holdUntil: null });
    expect(B).toMatchObject({ state: 'OUT', reason: 'FTQ_ME', outAtGateId: r.gate('FINISH') });
  });
});

describe('rules set per competition', () => {
  it('change who passes: the heart-rate limit and the time to present', async () => {
    const records = (r: Awaited<ReturnType<typeof ride>>) => [
      r.rec('A', 'ARRIVAL', '09:00'),
      ...r.presented('A', '09:05', 62),
      r.rec('B', 'ARRIVAL', '09:00'),
      ...r.presented('B', '09:18', 55),
    ];
    const national = await ride({ rules: { heartRateLimit: 64, presentationMinutes: 20 } });
    const strict = await ride({ rules: { heartRateLimit: 60, presentationMinutes: 15 } });
    await (await national.official('VET_GATE')).record(records(national)).expect(200);
    await (await strict.official('VET_GATE')).record(records(strict)).expect(200);

    const n = national.byHorse(await national.standings());
    expect([n.A!.state, n.B!.state]).toEqual(['ON_HOLD', 'ON_HOLD']);
    const s = strict.byHorse(await strict.standings());
    expect([s.A, s.B]).toMatchObject([
      { state: 'OUT', reason: 'FTQ_ME' },
      { state: 'OUT', reason: 'DSQ_LP' },
    ]);
  });
});

describe('starting and closing a competition', () => {
  it('opens timing when the organiser starts it, and freezes final results when they close it', async () => {
    const r = await ride({ start: false });
    const [vetGate, finish] = await Promise.all([r.official('VET_GATE'), r.official('FINISH')]);
    const refused = await vetGate.record([r.rec('A', 'ARRIVAL', '09:00')]).expect(409);
    expect(refused.body.message).toMatch(/isn’t live/);
    await r.close().expect(409);

    const { body: started } = await r.start().expect(200);
    expect(started).toMatchObject({ status: 'LIVE' });
    expect(Date.parse(started.startedAt)).toBeGreaterThan(Date.now() - 60_000);
    await r.start().expect(409);
    const { body: event } = await api().get(`/events/${r.slug}`).expect(200);
    expect(event.status).toBe('LIVE');
    await db.competition.update({
      where: { id: r.competitionId },
      data: { startedAt: new Date('2026-01-10T07:00:00Z') },
    });

    await vetGate
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:05', 55),
        r.rec('A', 'DEPARTURE', '09:45'),
        r.rec('B', 'ARRIVAL', '09:10'),
        ...r.presented('B', '09:15', 58),
      ])
      .expect(200);
    await finish
      .record([r.rec('A', 'ARRIVAL', '11:45'), ...r.presented('A', '11:50', 57)])
      .expect(200);

    const { body: closed } = await r.close().expect(200);
    expect(closed).toMatchObject({ status: 'CLOSED' });
    const final = await r.standings();
    expect(final.status).toBe('CLOSED');
    const { A, B, C } = r.byHorse(final);
    expect(A).toMatchObject({ state: 'FINISHED', position: 1, rideTimeMs: minutes(285 - 40) });
    // Still at the vet gate when the competition closed: did not complete.
    expect(B).toMatchObject({ state: 'OUT', reason: 'FTQ_FTC', position: null });
    expect(C).toMatchObject({ state: 'NOT_STARTED', position: null });

    // Nothing more is recorded, and the course and rules stay as they were.
    await finish.record([r.rec('B', 'ARRIVAL', '12:30')]).expect(409);
    const { body: course } = await api()
      .get(`${r.organiser.base}/course`)
      .set('Cookie', r.organiser.as)
      .expect(200);
    const { body: frozen } = await api()
      .put(`${r.organiser.base}/course`)
      .set('Cookie', r.organiser.as)
      .send({
        // The same loops and checkpoint, with only the rules changed.
        loops: course.loops.map((l: { id: string; distanceKm: number; restMinutes: number }) => ({
          id: l.id,
          distanceKm: l.distanceKm,
          restMinutes: l.restMinutes,
        })),
        checkpoints: course.gates
          .filter((g: { kind: string }) => g.kind === 'CHECKPOINT')
          .map((g: { id: string; distanceKm: number }) => ({ id: g.id, distanceKm: g.distanceKm })),
        rules: { heartRateLimit: 70, presentationMinutes: 30 },
      })
      .expect(400);
    expect(frozen.message).toMatch(/closed competition/);
    await r.close().expect(409);

    // Its only competition closed, the event is over, with its winner on the calendar.
    const { body: results } = await api()
      .get('/events')
      .query({ from: day(40), to: day(40), status: 'FINISHED' })
      .expect(200);
    expect(results).toMatchObject([
      {
        slug: r.slug,
        status: 'FINISHED',
        winner: { horse: { en: 'Horse A' }, rider: { en: 'Rider A' } },
      },
    ]);

    // The horse's and rider's histories carry the result.
    const horseId = (await db.entry.findUniqueOrThrow({ where: { id: r.horses.A } })).horseId;
    const { body: horse } = await api().get(`/horses/${horseId}`).expect(200);
    expect(horse.history[0].result).toMatchObject({
      outcome: 'FINISHED',
      position: 1,
      rideTimeMs: minutes(245),
      distanceKm: 80,
    });
    const riderB = (await db.entry.findUniqueOrThrow({ where: { id: r.horses.B } })).riderId;
    const { body: rider } = await api().get(`/riders/${riderB}`).expect(200);
    expect(rider.history[0].result).toMatchObject({
      outcome: 'OUT',
      reason: 'FTQ_FTC',
      position: null,
      distanceKm: 40,
    });
  });

  it('is only for the event’s organiser', async () => {
    const r = await ride({ start: false });
    const other = await account(app, db, 'Other Organiser', 'fan,organiser');
    await api().post(`${r.organiser.base}/start`).set('Cookie', other.cookie).expect(404);
    await r.start().expect(200);
    await api().post(`${r.organiser.base}/close`).set('Cookie', other.cookie).expect(404);
  });
});
