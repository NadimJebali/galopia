import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { smsInbox } from './support/phone.js';
import { rides } from './support/ride.js';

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

type Note = {
  id: string;
  kind: string;
  createdAt: string;
  read: boolean;
  event: { slug: string; name: { en: string } };
  competition: { id: string; class: string; discipline: string };
  horse: { name: { en: string } } | null;
  rider: { name: { en: string } } | null;
  gate: { kind: string; distanceKm: number } | null;
  reason: string | null;
  position: number | null;
  placings: { horse: { en: string }; rider: { en: string }; position: number | null }[];
};

/** A fan's account, following what it is given (kind and id). */
async function fan(name: string, follows: [string, string][] = []) {
  const { cookie } = await account(app, db, name, 'fan');
  for (const [kind, id] of follows) {
    await api().put(`/me/follows/${kind}/${id}`).set('Cookie', cookie).expect(200);
  }
  const notes = async () =>
    (await api().get('/me/notifications').set('Cookie', cookie).expect(200)).body as {
      items: Note[];
      unread: number;
      next: string | null;
    };
  return { cookie, notes };
}

/** The ids of a ride's horses and riders, by letter. */
async function people(r: Awaited<ReturnType<typeof ride>>) {
  const rows = await db.entry.findMany({ where: { competitionId: r.competitionId } });
  const of = (letter: string) => rows.find((e) => e.id === r.horses[letter])!;
  return { horse: (l: string) => of(l).horseId, rider: (l: string) => of(l).riderId };
}

/** Waits until `check` passes, for what the API does on its own, on the clock. */
async function eventually(check: () => Promise<void>, ms = 20_000) {
  const until = Date.now() + ms;
  for (;;) {
    try {
      return await check();
    } catch (err) {
      if (Date.now() > until) throw err;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

describe('notifications', () => {
  it('followers of a horse or its rider hear when it passes a vet gate, is out, or finishes; once each', async () => {
    const r = await ride();
    const p = await people(r);
    const ofHorse = await fan('Mona Fan', [['horse', p.horse('A')]]);
    const ofRider = await fan('Sami Fan', [['rider', p.rider('B')]]);
    const both = await fan('Lina Fan', [
      ['horse', p.horse('A')],
      ['rider', p.rider('A')],
    ]);
    const ofEvent = await fan('Omar Fan', [['event', r.eventId]]);

    const vet = await r.official('VET_GATE');
    const passA = [r.rec('A', 'ARRIVAL', '09:00'), ...r.presented('A', '09:05', 58)];
    await vet.record(passA).expect(200);
    await vet.record(passA).expect(200); // sent again from a phone: nothing new
    await vet
      .record([
        r.rec('B', 'ARRIVAL', '09:10'),
        r.rec('B', 'PRESENTATION', '09:15'),
        r.rec('B', 'HEART_RATE', '09:15', { heartRate: 60 }),
        r.rec('B', 'RESULT', '09:15', { result: 'OUT', reason: 'FTQ_GA' }),
      ])
      .expect(200);
    await vet.record([r.rec('A', 'DEPARTURE', '09:45')]).expect(200);
    // A slow recovery (12 minutes) is re-inspected: passed only once the vets pass it again.
    const ofC = await fan('Hedi Fan', [['horse', p.horse('C')]]);
    await vet
      .record([r.rec('C', 'ARRIVAL', '09:20'), ...r.presented('C', '09:32', 60)])
      .expect(200);
    const finish = await r.official('FINISH');
    const finishA = [r.rec('A', 'ARRIVAL', '11:30'), ...r.presented('A', '11:35', 56)];
    await finish.record(finishA).expect(200);

    // Sent just after the records are stored.
    await eventually(async () => {
      expect((await ofHorse.notes()).items.map((n) => n.kind)).toEqual(['FINISHED', 'GATE_PASSED']);
    });
    const horse = await ofHorse.notes();
    expect(horse.unread).toBe(2);
    expect(horse.items[1]).toMatchObject({
      read: false,
      event: { slug: r.slug },
      competition: { id: r.competitionId, class: 'CEI 1*', discipline: 'ENDURANCE' },
      horse: { name: { en: 'Horse A' } },
      rider: { name: { en: 'Rider A' } },
      gate: { kind: 'VET_GATE', distanceKm: 40 },
    });
    expect(horse.items[0]).toMatchObject({ position: 1, gate: { kind: 'FINISH' } });

    expect((await ofC.notes()).items).toEqual([]);
    await vet.record([r.rec('C', 'REINSPECTION', '09:50', { result: 'PASS' })]).expect(200);
    await eventually(async () => {
      expect((await ofC.notes()).items).toMatchObject([{ kind: 'GATE_PASSED' }]);
    });
    const rider = await ofRider.notes();
    expect(rider.items).toMatchObject([
      { kind: 'OUT', reason: 'FTQ_GA', horse: { name: { en: 'Horse B' } } },
    ]);
    // Following both the horse and its rider: each moment once.
    expect((await both.notes()).items.map((n) => n.kind)).toEqual(['FINISHED', 'GATE_PASSED']);
    // Following the event: no news of every horse at every gate.
    expect((await ofEvent.notes()).items).toEqual([]);

    // A correction that puts the horse out: the new moment, the old one left as it was.
    const finalResult = finishA.at(-1)!;
    await api()
      .post(`${r.organiser.base}/records/${finalResult.id}/correction`)
      .set('Cookie', r.organiser.as)
      .send({ result: 'OUT', reason: 'FTQ_ME' })
      .expect(201);
    await eventually(async () => {
      expect((await ofHorse.notes()).items.map((n) => [n.kind, n.reason])).toEqual([
        ['OUT', 'FTQ_ME'],
        ['FINISHED', null],
        ['GATE_PASSED', null],
      ]);
    });
  });

  it('a horse put out by the clock is news without anyone watching the ride', async () => {
    const r = await ride({ rules: { heartRateLimit: 64, presentationMinutes: 5 } });
    const p = await people(r);
    const ofHorse = await fan('Mona Fan', [['horse', p.horse('A')]]);
    const vet = await r.official('VET_GATE');
    // Arrived almost 5 minutes ago, with 5 minutes to be presented: out in 4 seconds.
    const iso = new Date(Date.now() - 5 * 60_000 + 4_000).toISOString();
    await vet
      .record([{ ...r.rec('A', 'ARRIVAL', '09:00'), officialTime: iso, deviceTime: iso }])
      .expect(200);
    expect((await ofHorse.notes()).items).toEqual([]);
    await eventually(async () => {
      expect((await ofHorse.notes()).items).toMatchObject([{ kind: 'OUT', reason: 'DSQ_LP' }]);
    });
  });

  it('closing publishes the results to followers of the event and of those in them; closing again, a correction', async () => {
    const r = await ride();
    const p = await people(r);
    const ofEvent = await fan('Omar Fan', [['event', r.eventId]]);
    const ofHorse = await fan('Mona Fan', [['horse', p.horse('A')]]);
    const ofRiders = await fan('Sami Fan', [
      ['rider', p.rider('A')],
      ['rider', p.rider('B')],
    ]);
    const nobody = await fan('Lina Fan');
    const vet = await r.official('VET_GATE');
    await vet
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:05', 58),
        r.rec('A', 'DEPARTURE', '09:45'),
        r.rec('B', 'ARRIVAL', '09:10'),
        ...r.presented('B', '09:15', 60),
        r.rec('B', 'DEPARTURE', '09:55'),
      ])
      .expect(200);
    const finish = await r.official('FINISH');
    await finish
      .record([
        r.rec('A', 'ARRIVAL', '11:30'),
        ...r.presented('A', '11:35', 56),
        r.rec('B', 'ARRIVAL', '11:40'),
        ...r.presented('B', '11:45', 55),
      ])
      .expect(200);
    await r.close().expect(200);

    const results = (n: Note[]) => n.filter((x) => x.kind.startsWith('RESULTS'));
    await eventually(async () => {
      expect(results((await ofRiders.notes()).items)).toHaveLength(1);
    });
    expect(results((await ofEvent.notes()).items)).toMatchObject([
      { kind: 'RESULTS', event: { slug: r.slug }, placings: [] },
    ]);
    expect(results((await ofHorse.notes()).items)).toMatchObject([
      { kind: 'RESULTS', placings: [{ horse: { en: 'Horse A' }, position: 1 }] },
    ]);
    expect(results((await ofRiders.notes()).items)).toMatchObject([
      {
        kind: 'RESULTS',
        placings: [
          { rider: { en: 'Rider A' }, position: 1 },
          { rider: { en: 'Rider B' }, position: 2 },
        ],
      },
    ]);
    expect((await nobody.notes()).items).toEqual([]);

    const admin = await account(app, db, 'Amel Admin', 'fan,admin');
    await api()
      .post(`/admin/competitions/${r.competitionId}/reopen`)
      .set('Cookie', admin.cookie)
      .expect(200);
    await r.close().expect(200);
    await eventually(async () => {
      expect(results((await ofEvent.notes()).items).map((n) => n.kind)).toEqual([
        'RESULTS_CORRECTED',
        'RESULTS',
      ]);
    });
  });

  it('each kind can be turned off; read state, pages of 30, and what is kept', async () => {
    const r = await ride();
    const p = await people(r);
    const ofHorse = await fan('Mona Fan', [['horse', p.horse('A')]]);
    const settings = () => api().get('/me/notification-settings').set('Cookie', ofHorse.cookie);
    expect((await settings().expect(200)).body).toEqual({
      gatePassed: true,
      out: true,
      finished: true,
      results: true,
    });
    await api()
      .put('/me/notification-settings')
      .set('Cookie', ofHorse.cookie)
      .send({ gatePassed: false, out: true, finished: true, results: true })
      .expect(200);
    expect((await settings().expect(200)).body).toMatchObject({ gatePassed: false });

    const vet = await r.official('VET_GATE');
    await vet
      .record([
        r.rec('A', 'ARRIVAL', '09:00'),
        ...r.presented('A', '09:05', 58),
        r.rec('A', 'DEPARTURE', '09:45'),
      ])
      .expect(200);
    const finish = await r.official('FINISH');
    await finish
      .record([r.rec('A', 'ARRIVAL', '11:30'), ...r.presented('A', '11:35', 56)])
      .expect(200);
    await eventually(async () => {
      expect((await ofHorse.notes()).items).toHaveLength(1);
    });
    const first = await ofHorse.notes();
    expect(first.items.map((n) => n.kind)).toEqual(['FINISHED']);
    expect(first.unread).toBe(1);

    // Read up to what was shown; anything newer stays unread.
    const unread = async () =>
      (await api().get('/me/notifications/unread').set('Cookie', ofHorse.cookie).expect(200)).body;
    expect(await unread()).toEqual({ count: 1 });
    await api()
      .post('/me/notifications/read')
      .set('Cookie', ofHorse.cookie)
      .send({ upTo: first.items[0]!.createdAt })
      .expect(204);
    expect(await unread()).toEqual({ count: 0 });
    expect((await ofHorse.notes()).items[0]!.read).toBe(true);

    // 30 at a time, newest first, steady when many share a moment.
    const user = await db.user.findFirstOrThrow({ where: { name: 'Mona Fan' } });
    const now = Date.now();
    const old = (count: number, createdAt: Date) =>
      db.notification.createMany({
        data: Array.from({ length: count }, () => ({
          userId: user.id,
          kind: 'GATE_PASSED' as const,
          competitionId: r.competitionId,
          entryId: r.horses.A,
          createdAt,
        })),
      });
    await old(150, new Date(now - 60_000));
    await old(1, new Date(now - 91 * 86_400_000));
    const page = await ofHorse.notes();
    expect(page.items).toHaveLength(30);
    const { body: older } = await api()
      .get('/me/notifications')
      .query({ before: page.next })
      .set('Cookie', ofHorse.cookie)
      .expect(200);
    expect(older.items).toHaveLength(30);
    expect(new Set([...page.items, ...older.items].map((n: Note) => n.id)).size).toBe(60);
    const count = () => db.notification.count({ where: { userId: user.id } });

    // The next notification drops those older than 90 days...
    await r.close().expect(200);
    await eventually(async () => {
      expect((await ofHorse.notes()).items[0]).toMatchObject({ kind: 'RESULTS' });
    }, 5000);
    expect(await count()).toBe(152);
    // ...and keeps the latest 200.
    await old(60, new Date(now - 120_000));
    const admin = await account(app, db, 'Amel Admin', 'fan,admin');
    await api()
      .post(`/admin/competitions/${r.competitionId}/reopen`)
      .set('Cookie', admin.cookie)
      .expect(200);
    await r.close().expect(200);
    await eventually(async () => expect(await count()).toBe(200), 5000);
    expect((await ofHorse.notes()).items.slice(0, 2).map((n) => n.kind)).toEqual([
      'RESULTS_CORRECTED',
      'RESULTS',
    ]);

    await api().get('/me/notifications').expect(401);
    await api().get('/me/notification-settings').expect(401);
  });
});
