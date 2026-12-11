import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { smsInbox } from './support/phone.js';
import { at, rides } from './support/ride.js';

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

type Receipt = { results: { status: string; problem?: string }[] };
const outcomes = (body: Receipt) => body.results.map((x) => x.problem ?? x.status);

describe('corrections', () => {
  it('an official corrects their own records: each correction supersedes one, and the old ones are kept', async () => {
    const r = await ride();
    const { record, cookie } = await r.official('VET_GATE');
    const arrival = r.rec('A', 'ARRIVAL', '09:12');
    const [presentation, ...rest] = r.presented('A', '09:20', 56);
    await record([arrival, presentation!, ...rest]).expect(200);

    // The arrival was two minutes earlier; then, on second thoughts, one.
    const fixed = r.rec('A', 'ARRIVAL', '09:10', { supersedes: arrival.id, note: 'Late tap' });
    const again = r.rec('A', 'ARRIVAL', '09:11', { supersedes: fixed.id });
    // The presentation was recorded by mistake: void it.
    const voided = r.rec('A', 'PRESENTATION', '09:20', {
      supersedes: presentation!.id,
      void: true,
    });
    const { body } = await record([fixed, again, voided]).expect(200);
    expect(outcomes(body)).toEqual(['stored', 'stored', 'stored']);

    const passage = r.byHorse(await r.standings()).A.gates[0];
    expect(passage).toMatchObject({ arrival: at('09:11'), presentation: null, presentations: 0 });
    // Nothing is lost: all seven records are kept, three of them superseded.
    const kept = await db.gateRecord.findMany({ where: { entryId: r.horses.A } });
    expect(kept).toHaveLength(7);
    expect(
      kept
        .filter((k) => k.supersedesId)
        .map((k) => k.supersedesId)
        .sort(),
    ).toEqual([arrival.id, fixed.id, presentation!.id].sort());

    // A record is superseded once; a correction keeps its record's kind and horse.
    const { body: refused } = await record([
      r.rec('A', 'ARRIVAL', '09:13', { supersedes: arrival.id }),
      r.rec('A', 'DEPARTURE', '10:00', { supersedes: again.id }),
      r.rec('B', 'ARRIVAL', '09:11', { supersedes: again.id }),
      r.rec('A', 'ARRIVAL', '09:11', { supersedes: crypto.randomUUID() }),
    ]).expect(200);
    expect(outcomes(refused)).toEqual([
      'alreadySuperseded',
      'correctionMismatch',
      'correctionMismatch',
      'supersededUnknown',
    ]);
    // The phone lists the official's records that count, to correct them.
    const { body: mine } = await api()
      .get(`/official/competitions/${r.competitionId}/gates/${r.gate('VET_GATE')}/records`)
      .set('Cookie', cookie)
      .expect(200);
    expect(mine.map((m: { id: string }) => m.id).sort()).toEqual(
      [again.id, ...rest.map((x) => x.id)].sort(),
    );
    expect(mine.find((m: { id: string }) => m.id === again.id)).toMatchObject({
      kind: 'ARRIVAL',
      officialTime: at('09:11'),
      supersedesId: fixed.id,
    });

    // Sending a correction again is harmless, like any record.
    expect(outcomes((await record([again]).expect(200)).body)).toEqual(['duplicate']);

    // Officials correct only their own records, at their own gate.
    const other = await r.official('VET_GATE');
    const { body: notTheirs } = await other
      .record([r.rec('A', 'ARRIVAL', '09:09', { supersedes: again.id })])
      .expect(200);
    expect(outcomes(notTheirs)).toEqual(['supersededUnknown']);
  });

  it('an organiser corrects any gate record of their ride while it is live', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    const arrival = r.rec('A', 'ARRIVAL', '09:12');
    const heartRate = r.rec('A', 'HEART_RATE', '09:20', { heartRate: 66 });
    await record([arrival, r.rec('A', 'PRESENTATION', '09:20'), heartRate]).expect(200);
    const records = `${r.organiser.base}/records`;

    const { body: corrected } = await api()
      .post(`${records}/${heartRate.id}/correction`)
      .set('Cookie', r.organiser.cookie)
      .send({ heartRate: 60, note: 'Misread the monitor' })
      .expect(201);
    expect(corrected).toMatchObject({
      supersedesId: heartRate.id,
      kind: 'HEART_RATE',
      heartRate: 60,
      officialTime: at('09:20'),
      note: 'Misread the monitor',
    });
    await api()
      .post(`${records}/${arrival.id}/correction`)
      .set('Cookie', r.organiser.cookie)
      .send({ officialTime: at('09:08') })
      .expect(201);
    expect(r.byHorse(await r.standings()).A.gates[0]).toMatchObject({
      arrival: at('09:08'),
      heartRate: 60,
      recoveryMs: 12 * 60_000,
    });

    // The ride's records, old and new, each with what superseded it.
    const { body: all } = await api().get(records).set('Cookie', r.organiser.cookie).expect(200);
    const old = all.find((x: { id: string }) => x.id === heartRate.id);
    expect(old).toMatchObject({ supersededById: corrected.id, heartRate: 66 });
    expect(all).toHaveLength(5);

    // Only the head of a chain can be corrected, only by its own organiser, and only while live.
    await api()
      .post(`${records}/${heartRate.id}/correction`)
      .set('Cookie', r.organiser.cookie)
      .send({ heartRate: 61 })
      .expect(409);
    const stranger = await account(app, db, 'Other Organiser', 'fan,organiser');
    await api()
      .post(`${records}/${corrected.id}/correction`)
      .set('Cookie', stranger.cookie)
      .send({ heartRate: 61 })
      .expect(404);
    await r.close().expect(200);
    await api()
      .post(`${records}/${corrected.id}/correction`)
      .set('Cookie', r.organiser.cookie)
      .send({ void: true })
      .expect(409);
  });
});

describe('change history', () => {
  it('logs every change to an event, its entries, gate records and results, with who, when, and the old and new values', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    const arrival = r.rec('A', 'ARRIVAL', '09:12');
    await record([arrival]).expect(200);
    await record([r.rec('A', 'ARRIVAL', '09:10', { supersedes: arrival.id })]).expect(200);
    await api()
      .patch(`${r.organiser.base}/entries/${r.horses.C}`)
      .set('Cookie', r.organiser.cookie)
      .send({ status: 'WITHDRAWN' })
      .expect(200);
    const event = `/organiser/events/${r.eventId}`;
    const { body: details } = await api().get(event).set('Cookie', r.organiser.cookie).expect(200);
    await api()
      .put(event)
      .set('Cookie', r.organiser.cookie)
      .send({
        ...details,
        name: { ...details.name, en: 'Renamed ride' },
        competitions: details.competitions.map((c: object) => ({
          ...c,
          startsAt: (c as { startsAt: string }).startsAt.slice(0, 16),
        })),
      })
      .expect(200);
    await r.close().expect(200);

    const {
      body: { items: changes },
    } = await api().get(`${event}/changes`).set('Cookie', r.organiser.cookie).expect(200);
    type Change = {
      at: string;
      actor: { name: string };
      subject: string;
      action: string;
      before: Record<string, unknown> | null;
      after: Record<string, unknown> | null;
    };
    const list = changes as Change[];
    // Newest first.
    expect(list.map((c) => Date.parse(c.at))).toEqual(
      list.map((c) => Date.parse(c.at)).toSorted((a, b) => b - a),
    );
    const find = (subject: string, action: string) =>
      list.find((c) => c.subject === subject && c.action === action);

    expect(find('EVENT', 'CREATED')).toMatchObject({ before: null });
    expect(find('EVENT', 'UPDATED')).toMatchObject({
      actor: { name: expect.stringContaining('Organiser') },
      before: { name: { en: expect.not.stringContaining('Renamed') } },
      after: { name: { en: 'Renamed ride' } },
    });
    expect(find('COMPETITION', 'UPDATED')?.after).toHaveProperty('loops');
    expect(find('ENTRY', 'CREATED')?.after).toHaveProperty('bib');
    expect(find('ENTRY', 'UPDATED')).toMatchObject({
      before: { status: 'ENTERED' },
      after: { status: 'WITHDRAWN' },
    });
    expect(find('COMPETITION', 'STARTED')).toMatchObject({ after: { status: 'LIVE' } });
    expect(find('GATE_RECORD', 'CORRECTED')).toMatchObject({
      before: { officialTime: at('09:12') },
      after: { officialTime: at('09:10') },
    });
    expect(find('COMPETITION', 'CLOSED')).toMatchObject({
      before: { status: 'LIVE' },
      after: { status: 'CLOSED', results: expect.any(Array) },
    });

    const stranger = await account(app, db, 'Other Organiser', 'fan,organiser');
    await api().get(`${event}/changes`).set('Cookie', stranger.cookie).expect(404);
  });
});

describe('reopening', () => {
  it('an admin reopens a closed competition: its results are withdrawn, timing reopens, and it is logged', async () => {
    const r = await ride();
    const { record } = await r.official('VET_GATE');
    await record([r.rec('A', 'ARRIVAL', '09:12')]).expect(200);
    await r.close().expect(200);
    const reopen = `/admin/competitions/${r.competitionId}/reopen`;

    await api().post(reopen).set('Cookie', r.organiser.cookie).expect(403);
    const admin = await account(app, db, 'Amel Admin', 'fan,admin');
    // Admins find closed competitions to reopen, most recently closed first.
    await api().get('/admin/competitions/closed').set('Cookie', r.organiser.cookie).expect(403);
    const { body: closed } = await api()
      .get('/admin/competitions/closed')
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(closed[0]).toMatchObject({
      id: r.competitionId,
      eventId: r.eventId,
      event: { en: expect.any(String) },
      class: expect.any(String),
      closedAt: expect.any(String),
    });
    await api().post(reopen).set('Cookie', admin.cookie).expect(200);
    const { body: after } = await api()
      .get('/admin/competitions/closed')
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(after.map((c: { id: string }) => c.id)).not.toContain(r.competitionId);
    expect((await r.standings()).status).toBe('LIVE');
    expect(await db.enduranceResult.count({ where: { competitionId: r.competitionId } })).toBe(0);
    await record([r.rec('A', 'ARRIVAL', '09:13')]).expect(200);
    // Only a closed competition can be reopened.
    await api().post(reopen).set('Cookie', admin.cookie).expect(409);

    const {
      body: { items: changes },
    } = await api()
      .get(`/organiser/events/${r.eventId}/changes`)
      .set('Cookie', r.organiser.cookie)
      .expect(200);
    expect(changes[0]).toMatchObject({
      subject: 'COMPETITION',
      action: 'REOPENED',
      actor: { name: 'Amel Admin' },
      before: { status: 'CLOSED', results: expect.any(Array) },
      after: { status: 'LIVE' },
    });
  });
});
