import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { freshNumber, signInByPhone, smsInbox } from './support/phone.js';

const db = testDb();
const inbox = smsInbox();
let app: INestApplication;
const api = () => request(app.getHttpServer());

/** The ride starts at 07:00 on 10 January 2026; `at('09:12')` is a time that day. */
const START = '2026-01-10T07:00:00.000Z';
const at = (hhmm: string) => `2026-01-10T${hhmm}:00.000Z`;
const minutes = (n: number) => n * 60_000;

type Gate = 'checkpoint' | 'vetGate' | 'finish';
/** A row of the standings, as the tests read it. */
type Row = {
  entry: { horse: { name: { en: string } } };
  averageSpeedKmh: number;
  gates: Record<string, unknown>[];
  [field: string]: unknown;
};

/**
 * An organiser's 80 km ride: a checkpoint at 20 km, a vet gate at 40 km followed by a 40-minute
 * rest, and the finish. Horses A, B and C are entered with bibs 1, 2 and 3. `official(gate)`
 * signs in an accepted official for that gate, who can `record` there.
 */
async function ride() {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const as = organiser.cookie;
  const details = {
    name: { en: 'Douz Ride', fr: 'Raid de Douz', ar: 'رحلة دوز' },
    venue: { en: 'Douz', fr: 'Douz', ar: 'دوز' },
    governorate: 'kebili',
    startDate: day(40),
    endDate: day(40),
    description: { en: '', fr: '', ar: '' },
  };
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', as)
    .send({
      ...details,
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 1*', distanceKm: 80, startsAt: `${day(40)}T07:00` },
      ],
    })
    .expect(201);
  const competitionId: string = event.competitions[0].id;
  const base = `/organiser/events/${event.id}/competitions/${competitionId}`;
  const { body: course } = await api()
    .put(`${base}/course`)
    .set('Cookie', as)
    .send({
      loops: [
        { distanceKm: 40, restMinutes: 40 },
        { distanceKm: 40, restMinutes: 0 },
      ],
      checkpoints: [{ distanceKm: 20 }],
      rules: { heartRateLimit: 64, presentationMinutes: 15 },
    })
    .expect(200);
  const [checkpoint, vetGate, finish] = (course.gates as { id: string }[]).map((g) => g.id);
  const gates: Record<Gate, string> = {
    checkpoint: checkpoint!,
    vetGate: vetGate!,
    finish: finish!,
  };
  const horses: Record<string, string> = {};
  for (const [bib, letter] of ['A', 'B', 'C'].entries()) {
    const { body } = await api()
      .post(`${base}/entries`)
      .set('Cookie', as)
      .send({
        bib: bib + 1,
        rider: { name: `Rider ${letter}` },
        horse: { name: `Horse ${letter}` },
        club: null,
      })
      .expect(201);
    horses[letter] = body.id;
  }
  // The ride already happened: the API only lets organisers plan future events.
  await db.competition.update({
    where: { id: competitionId },
    data: { startsAt: new Date(START) },
  });

  async function official(gate: Gate) {
    const number = freshNumber();
    const { body: invited } = await api()
      .post(`${base}/officials`)
      .set('Cookie', as)
      .send({ phoneNumber: number, gateId: gates[gate] })
      .expect(201);
    const { cookie } = await signInByPhone(app, inbox, number);
    await api().post(`/me/assignments/${invited.id}/accept`).set('Cookie', cookie).expect(200);
    const record = (records: object[], gateId = gates[gate]) =>
      api()
        .post(`/official/competitions/${competitionId}/gates/${gateId}/records`)
        .set('Cookie', cookie)
        .send({ records });
    return { record, cookie };
  }

  /** A record as a phone sends it, with no clock correction. */
  const rec = (horse: string, kind: string, hhmm: string, extra: object = {}) => ({
    id: randomUUID(),
    entryId: horses[horse],
    kind,
    officialTime: at(hhmm),
    deviceTime: at(hhmm),
    clockOffsetMs: 0,
    handTyped: false,
    ...extra,
  });
  const standings = async () =>
    (await api().get(`/competitions/${competitionId}/standings`).expect(200)).body;
  const byHorse = (body: { standings: Row[] }) =>
    Object.fromEntries(body.standings.map((s) => [s.entry.horse.name.en.slice(-1), s])) as Record<
      string,
      Row
    >;

  return {
    competitionId,
    gates,
    horses,
    official,
    rec,
    standings,
    byHorse,
    organiser: { as, base, eventId: event.id as string, details },
  };
}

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
    const { record } = await r.official('vetGate');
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
      gates: [{ gateId: r.gates.vetGate, arrival: at('09:12') }],
    });
  });

  it('takes records only at the official’s own gate, and only what that gate records', async () => {
    const r = await ride();
    const checkpoint = await r.official('checkpoint');
    const vetGate = await r.official('vetGate');

    await vetGate.record([r.rec('A', 'ARRIVAL', '11:50')], r.gates.finish).expect(404);
    await api()
      .post(`/official/competitions/${r.competitionId}/gates/${r.gates.vetGate}/records`)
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

describe('standings', () => {
  it('rank horses by how far they have come, then by when they got there', async () => {
    const r = await ride();
    const checkpoint = await r.official('checkpoint');
    const vetGate = await r.official('vetGate');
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

  it('leave the time in hold out of the ride time, rank finishers by arrival, and put horses that are out last', async () => {
    const r = await ride();
    const checkpoint = await r.official('checkpoint');
    const vetGate = await r.official('vetGate');
    const finish = await r.official('finish');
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
        r.rec('A', 'PRESENTATION', '09:16'),
        r.rec('A', 'RESULT', '09:17', { result: 'PASS' }),
        r.rec('B', 'PRESENTATION', '09:20'),
        r.rec('B', 'RESULT', '09:21', { result: 'PASS' }),
        r.rec('C', 'ARRIVAL', '09:40'),
        r.rec('C', 'PRESENTATION', '09:55'),
        r.rec('C', 'HEART_RATE', '09:55', { heartRate: 70 }),
        r.rec('C', 'RESULT', '09:56', { result: 'OUT', reason: 'ME' }),
        r.rec('A', 'DEPARTURE', '09:56'),
        r.rec('B', 'DEPARTURE', '10:00'),
      ])
      .expect(200);
    await finish
      .record([r.rec('A', 'ARRIVAL', '11:56'), r.rec('B', 'ARRIVAL', '12:10')])
      .expect(200);

    const body = await r.standings();
    expect(body.standings.map((s: { entry: { bib: number } }) => s.entry.bib)).toEqual([1, 2, 3]);
    const { A, B, C } = r.byHorse(body);
    expect(A).toMatchObject({
      position: 1,
      state: 'FINISHED',
      distanceKm: 80,
      rideTimeMs: minutes(252), // 2:12 to the vet gate, then 2:00 from leaving it
      gapMs: 0,
      positionChange: 1,
    });
    expect(A.averageSpeedKmh).toBeCloseTo(19.05, 2);
    expect(B).toMatchObject({
      position: 2,
      state: 'FINISHED',
      rideTimeMs: minutes(260),
      gapMs: minutes(14),
      positionChange: -1,
    });
    expect(C).toMatchObject({
      position: null,
      state: 'OUT',
      reason: 'ME',
      outAtGateId: r.gates.vetGate,
      distanceKm: 40,
      lastHeartRate: 70,
      gapMs: null,
    });
  });

  it('show every horse as not started before the start', async () => {
    const r = await ride();
    await db.competition.update({
      where: { id: r.competitionId },
      data: { startsAt: new Date(Date.now() + 3_600_000) },
    });
    const body = await r.standings();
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
    const checkpoint = await r.official('checkpoint');
    await checkpoint.record([r.rec('A', 'ARRIVAL', '08:00')]).expect(200);
    const { as, base, eventId, details } = r.organiser;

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
