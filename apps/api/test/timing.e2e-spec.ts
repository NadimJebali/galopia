import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { smsInbox } from './support/phone.js';
import { at, minutes, rides } from './support/ride.js';

const db = testDb();
const inbox = smsInbox();
let app: INestApplication;
const api = () => request(app.getHttpServer());

const ride = rides(() => ({ app, db, inbox }));

beforeAll(async () => {
  app = await createTestApp({ sms: inbox.sms });
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('recording at a gate', () => {
  it('stores a record once, however often it is sent, and answers with the server time', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    const arrival = r.rec('A', 'ARRIVAL', '09:12');

    const before = Date.now();
    const { body } = await record([arrival]).expect(200);
    expect(body.results).toEqual([{ id: arrival.id, status: 'stored' }]);
    expect(Date.parse(body.serverTime)).toBeGreaterThanOrEqual(before);

    const { body: again } = await record([arrival]).expect(200);
    expect(again.results).toEqual([{ id: arrival.id, status: 'duplicate' }]);
    const { body: changed } = await record([{ ...arrival, officialTime: at('09:13') }]).expect(200);
    expect(changed.results).toEqual([{ id: arrival.id, status: 'rejected', problem: 'idTaken' }]);

    const standings = await r.standings();
    expect(r.byHorse(standings).A).toMatchObject({
      distanceKm: 40,
      gates: [{ gateId: r.gate('VET_GATE'), arrival: at('09:12') }],
    });
  });

  it('says when the standings were read, so a page estimates positions from the same moment', async () => {
    const r = await ride();
    const before = Date.now();
    const standings = await r.standings();
    expect(Date.parse(standings.serverTime)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(standings.serverTime)).toBeLessThanOrEqual(Date.now());
  });

  it('stores only what is new when a phone sends its queue again after losing the receipt', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    // Recorded offline: the first send reached the server, but its receipt never reached the phone.
    const arrival = r.rec('A', 'ARRIVAL', '09:12');
    const presented = r.presented('A', '09:20', 56);
    await record([arrival, ...presented.slice(0, 1)]).expect(200);

    // The phone sends its whole queue, with one record in it twice, an hour late and out of order.
    const { body } = await record([...presented.toReversed(), arrival, arrival]).expect(200);
    expect(body.results.map((x: { status: string }) => x.status)).toEqual([
      'stored',
      'stored',
      'duplicate',
      'duplicate',
      'duplicate',
    ]);

    // What counts is when things happened, not when they were sent.
    const passage = r.byHorse(await r.standings()).A.gates[0];
    expect(passage).toMatchObject({
      arrival: at('09:12'),
      presentation: at('09:20'),
      heartRate: 56,
      result: 'PASS',
      recoveryMs: minutes(8),
      presentations: 1,
    });
    const count = await db.gateRecord.count({ where: { entryId: r.horses.A } });
    expect(count).toBe(4);
  });

  it('marks the times an official typed by hand', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    await record([
      r.rec('A', 'ARRIVAL', '09:12', { handTyped: true }),
      ...r.presented('A', '09:20', 56),
      r.rec('B', 'ARRIVAL', '09:14'),
    ]).expect(200);

    const horses = r.byHorse(await r.standings());
    expect(horses.A.gates[0].handTyped).toEqual(['ARRIVAL']);
    expect(horses.B.gates[0].handTyped).toEqual([]);
  });

  it('takes records only at the official’s own gate, and only what that gate records', async () => {
    const r = await ride();
    const checkpoint = await r.official('CHECKPOINT');
    const vetGate = await r.official('VET_GATE');

    await vetGate.record([r.rec('A', 'ARRIVAL', '11:50')], r.gate('FINISH')).expect(404);
    await api()
      .post(`/official/competitions/${r.competitionId}/gates/${r.gate('VET_GATE')}/records`)
      .send({ records: [r.rec('A', 'ARRIVAL', '09:12')] })
      .expect(401);

    const elsewhere = await ride();
    const { body } = await vetGate
      .record([
        r.rec('A', 'HEART_RATE', '09:16'),
        r.rec('A', 'RESULT', '09:17', { result: 'OUT' }),
        { ...r.rec('A', 'ARRIVAL', '09:12'), entryId: elsewhere.horses.A },
        r.rec('B', 'ARRIVAL', '09:10'),
      ])
      .expect(200);
    expect(
      body.results.map((x: { status: string; problem?: string }) => x.problem ?? x.status),
    ).toEqual(['heartRateMissing', 'reasonMissing', 'entryUnknown', 'stored']);
    await api()
      .patch(`${r.organiser.base}/entries/${r.horses.C}`)
      .set('Cookie', r.organiser.as)
      .send({ status: 'WITHDRAWN' })
      .expect(200);
    const { body: withdrawn } = await vetGate.record([r.rec('C', 'ARRIVAL', '09:40')]).expect(200);
    expect(withdrawn.results[0].problem).toBe('entryWithdrawn');
    const { body: atCheckpoint } = await checkpoint
      .record([r.rec('A', 'PRESENTATION', '08:01'), r.rec('A', 'ARRIVAL', '08:00')])
      .expect(200);
    expect(
      atCheckpoint.results.map((x: { status: string; problem?: string }) => x.problem ?? x.status),
    ).toEqual(['kindNotAtGate', 'stored']);
  });
});

describe('re-inspection', () => {
  it('records the vets’ re-inspection of a slow recovery; out at re-inspection is out at that gate', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    // Both took over ten minutes to recover, so the vets see them again before they leave.
    await record([
      r.rec('A', 'ARRIVAL', '09:00'),
      ...r.presented('A', '09:12', 56),
      r.rec('B', 'ARRIVAL', '09:00'),
      ...r.presented('B', '09:11', 58),
    ]).expect(200);
    let horses = r.byHorse(await r.standings());
    expect(horses.A.gates[0]).toMatchObject({ reinspection: true, reinspected: null });

    const { body } = await record([
      r.rec('A', 'REINSPECTION', '09:45', { result: 'PASS' }),
      r.rec('B', 'REINSPECTION', '09:44', { result: 'OUT', reason: 'FTQ_GA' }),
      r.rec('B', 'REINSPECTION', '09:44'),
      r.rec('B', 'REINSPECTION', '09:44', { result: 'OUT' }),
    ]).expect(200);
    expect(
      body.results.map((x: { status: string; problem?: string }) => x.problem ?? x.status),
    ).toEqual(['stored', 'stored', 'resultMissing', 'reasonMissing']);

    horses = r.byHorse(await r.standings());
    expect(horses.A).toMatchObject({ state: 'ON_HOLD', gates: [{ reinspected: 'PASS' }] });
    expect(horses.B).toMatchObject({
      state: 'OUT',
      reason: 'FTQ_GA',
      outAtGateId: r.gate('VET_GATE'),
      gates: [{ reinspected: 'OUT', reason: 'FTQ_GA' }],
    });

    // Only vet gates re-inspect.
    const finish = await r.official('FINISH');
    const { body: atFinish } = await finish
      .record([r.rec('A', 'REINSPECTION', '11:00', { result: 'PASS' })])
      .expect(200);
    expect(atFinish.results[0].problem).toBe('kindNotAtGate');
  });

  it('give each gate’s compulsory rest with the standings, for officials’ phones to time it', async () => {
    const r = await ride();
    const standings = await r.standings();
    expect(
      standings.gates.map((g: { kind: string; restMinutes: number }) => [g.kind, g.restMinutes]),
    ).toEqual([
      ['CHECKPOINT', 0],
      ['VET_GATE', 40],
      ['FINISH', 0],
    ]);
  });
});

describe('standings', () => {
  it('rank horses by how far they have come, then by when they got there', async () => {
    const r = await ride();
    const checkpoint = await r.official('CHECKPOINT');
    const vetGate = await r.official('VET_GATE');
    await checkpoint
      .record([
        r.rec('A', 'ARRIVAL', '08:00'),
        r.rec('B', 'ARRIVAL', '08:05'),
        r.rec('C', 'ARRIVAL', '08:10'),
      ])
      .expect(200);
    await vetGate
      .record([
        r.rec('B', 'ARRIVAL', '09:10'),
        r.rec('A', 'ARRIVAL', '09:12'),
        // A is presented again after missing the limit; the later presentation counts,
        // whatever order the records arrive in.
        r.rec('A', 'PRESENTATION', '09:16'),
        r.rec('A', 'HEART_RATE', '09:16', { heartRate: 52 }),
        r.rec('A', 'PRESENTATION', '09:14'),
        r.rec('A', 'HEART_RATE', '09:14', { heartRate: 66 }),
        r.rec('A', 'RESULT', '09:17', { result: 'PASS' }),
        r.rec('B', 'PRESENTATION', '09:20'),
        r.rec('B', 'HEART_RATE', '09:20', { heartRate: 58 }),
        r.rec('B', 'RESULT', '09:21', { result: 'PASS' }),
      ])
      .expect(200);

    const body = await r.standings();
    expect(body.standings.map((s: { entry: { bib: number } }) => s.entry.bib)).toEqual([2, 1, 3]);
    const { A, B, C } = r.byHorse(body);
    expect(B).toMatchObject({
      position: 1,
      state: 'ON_HOLD',
      distanceKm: 40,
      rideTimeMs: minutes(130),
      gapMs: 0,
      lastHeartRate: 58,
      positionChange: 1, // second at the checkpoint
      holdUntil: at('10:00'), // presented at 09:20, then 40 minutes' rest
    });
    expect(B.averageSpeedKmh).toBeCloseTo(18.46, 2);
    expect(B.gates[1]).toMatchObject({ heartRate: 58, recoveryMs: minutes(10), result: 'PASS' });
    expect(A).toMatchObject({
      position: 2,
      state: 'ON_HOLD',
      rideTimeMs: minutes(132),
      gapMs: minutes(2),
      lastHeartRate: 52,
      positionChange: -1,
      holdUntil: at('09:56'),
    });
    expect(A.gates[1]).toMatchObject({ heartRate: 52, recoveryMs: minutes(4) });
    expect(C).toMatchObject({
      position: 3,
      state: 'RIDING',
      distanceKm: 20,
      rideTimeMs: minutes(70),
      gapMs: minutes(5), // behind B at the checkpoint
      lastHeartRate: null,
      positionChange: null,
      holdUntil: null,
    });
    expect(C.averageSpeedKmh).toBeCloseTo(17.14, 2);
    expect(body.gates.map((g: { kind: string }) => g.kind)).toEqual([
      'CHECKPOINT',
      'VET_GATE',
      'FINISH',
    ]);
  });

  it('leave the rest out of the ride time, rank finishers by arrival, and put horses that are out last', async () => {
    const r = await ride();
    const checkpoint = await r.official('CHECKPOINT');
    const vetGate = await r.official('VET_GATE');
    const finish = await r.official('FINISH');
    await checkpoint
      .record([
        r.rec('A', 'ARRIVAL', '08:00'),
        r.rec('B', 'ARRIVAL', '08:05'),
        r.rec('C', 'ARRIVAL', '08:10'),
      ])
      .expect(200);
    await vetGate
      .record([
        r.rec('B', 'ARRIVAL', '09:10'),
        r.rec('A', 'ARRIVAL', '09:12'),
        ...r.presented('A', '09:16', 52),
        ...r.presented('B', '09:20', 58),
        r.rec('C', 'ARRIVAL', '09:40'),
        r.rec('C', 'PRESENTATION', '09:55'),
        r.rec('C', 'HEART_RATE', '09:55', { heartRate: 70 }),
        r.rec('C', 'RESULT', '09:56', { result: 'OUT', reason: 'FTQ_ME' }),
        r.rec('A', 'DEPARTURE', '09:56'),
        r.rec('B', 'DEPARTURE', '10:00'),
      ])
      .expect(200);
    await finish
      .record([
        r.rec('A', 'ARRIVAL', '11:56'),
        ...r.presented('A', '12:05', 58),
        r.rec('B', 'ARRIVAL', '12:10'),
        ...r.presented('B', '12:20', 60),
      ])
      .expect(200);

    const body = await r.standings();
    expect(body.standings.map((s: { entry: { bib: number } }) => s.entry.bib)).toEqual([1, 2, 3]);
    const { A, B, C } = r.byHorse(body);
    expect(A).toMatchObject({
      position: 1,
      state: 'FINISHED',
      distanceKm: 80,
      // 4:56 from the start to the finish line, less the 40 minutes' rest
      rideTimeMs: minutes(256),
      gapMs: 0,
      positionChange: 1,
    });
    expect(A.averageSpeedKmh).toBeCloseTo(18.75, 2);
    expect(B).toMatchObject({
      position: 2,
      state: 'FINISHED',
      rideTimeMs: minutes(270),
      gapMs: minutes(14),
      positionChange: -1,
    });
    expect(C).toMatchObject({
      position: null,
      state: 'OUT',
      reason: 'FTQ_ME',
      outAtGateId: r.gate('VET_GATE'),
      distanceKm: 40,
      lastHeartRate: 70,
      gapMs: null,
    });
  });

  it('show every horse as not started until the organiser starts the competition', async () => {
    const r = await ride({ start: false });
    const body = await r.standings();
    expect(body.status).toBe('SCHEDULED');
    expect(
      body.standings.map((s: { state: string; position: number | null }) => [s.state, s.position]),
    ).toEqual([
      ['NOT_STARTED', null],
      ['NOT_STARTED', null],
      ['NOT_STARTED', null],
    ]);
    expect(body.updatedAt).toBeNull();
  });

  it('are public, and only for endurance competitions', async () => {
    await api().get(`/competitions/${randomUUID()}/standings`).expect(404);
  });
});

describe('a ride with timing records', () => {
  it('keeps its gates and competitions: the organiser can’t remove them', async () => {
    const r = await ride();
    const checkpoint = await r.official('CHECKPOINT');
    await checkpoint.record([r.rec('A', 'ARRIVAL', '08:00')]).expect(200);
    const { as, base, details } = r.organiser;
    const { eventId } = r;

    const { body: refused } = await api()
      .put(`${base}/course`)
      .set('Cookie', as)
      .send({
        loops: [
          { distanceKm: 40, restMinutes: 40 },
          { distanceKm: 40, restMinutes: 0 },
        ],
        checkpoints: [],
        rules: { heartRateLimit: 64, presentationMinutes: 15 },
      })
      .expect(400);
    expect(refused.message).toMatch(/timing records/);
    await api()
      .put(`/organiser/events/${eventId}`)
      .set('Cookie', as)
      .send({
        ...details,
        competitions: [
          {
            discipline: 'ENDURANCE',
            class: 'CEI 2*',
            distanceKm: 120,
            startsAt: `${day(40)}T06:00`,
          },
        ],
      })
      .expect(400);

    expect(r.byHorse(await r.standings()).A).toMatchObject({ distanceKm: 20 });
  });
});
