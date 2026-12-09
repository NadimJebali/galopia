import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './accounts.js';
import { freshNumber, signInByPhone, type smsInbox } from './phone.js';

/** Rides start at 07:00 on 10 January 2026; `at('09:12')` is a time that day. */
export const START = '2026-01-10T07:00:00.000Z';
export const at = (hhmm: string) => `2026-01-10T${hhmm}:00.000Z`;
export const minutes = (n: number) => n * 60_000;

/** A row of the standings, as the tests read it. */
export type Row = {
  entry: { horse: { name: { en: string } } };
  averageSpeedKmh: number;
  gates: Record<string, unknown>[];
  [field: string]: unknown;
};

type Options = {
  /** Loops in order; the default is 40 km with 40 minutes' rest, then 40 km to the finish. */
  loops?: { distanceKm: number; restMinutes: number }[];
  checkpoints?: { distanceKm: number }[];
  rules?: {
    heartRateLimit: number;
    presentationMinutes: number;
    finalPresentationMinutes?: number;
    maxSpeedKmh?: number | null;
    timeLimitMinutes?: number | null;
  };
  /** Start the competition (the default), as the organiser does on the day. */
  start?: boolean;
};

/**
 * Rides for the tests: an organiser's endurance competition, by default 80 km with a checkpoint
 * at 20 km, a vet gate at 40 km and the finish, and horses A, B and C with bibs 1 to 3. It is
 * started, and its start moved to 07:00 on 10 January 2026 so records can use fixed times.
 * `official(gate)` signs in an accepted official for a gate (by kind and order: 'VET_GATE' is the
 * first vet gate, 'VET_GATE:2' the second), who can `record` there.
 */
export function rides(
  context: () => {
    app: INestApplication;
    db: PrismaClient;
    inbox: ReturnType<typeof smsInbox>;
  },
) {
  return async function ride({
    loops = [
      { distanceKm: 40, restMinutes: 40 },
      { distanceKm: 40, restMinutes: 0 },
    ],
    checkpoints = [{ distanceKm: 20 }],
    rules = { heartRateLimit: 64, presentationMinutes: 15 },
    start = true,
  }: Options = {}) {
    const { app, db, inbox } = context();
    const api = () => request(app.getHttpServer());
    const organiser = await account(app, db, `Olfa Organiser ${randomUUID()}`, 'fan,organiser');
    const as = organiser.cookie;
    const distanceKm = loops.reduce((sum, l) => sum + l.distanceKm, 0);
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
          { discipline: 'ENDURANCE', class: 'CEI 1*', distanceKm, startsAt: `${day(40)}T07:00` },
        ],
      })
      .expect(201);
    const competitionId: string = event.competitions[0].id;
    const base = `/organiser/events/${event.id}/competitions/${competitionId}`;
    const { body: course } = await api()
      .put(`${base}/course`)
      .set('Cookie', as)
      .send({ loops, checkpoints, rules })
      .expect(200);
    const gateList = course.gates as { id: string; kind: string }[];
    /** A gate by kind and order: 'CHECKPOINT', 'VET_GATE', 'VET_GATE:2', 'FINISH'. */
    const gate = (name: string) => {
      const [kind, n = '1'] = name.split(':');
      const id = gateList.filter((g) => g.kind === kind)[Number(n) - 1]?.id;
      if (!id) throw new Error(`No gate ${name}`);
      return id;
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

    const startNow = () => api().post(`${base}/start`).set('Cookie', as);
    const close = () => api().post(`${base}/close`).set('Cookie', as);
    if (start) {
      await startNow().expect(200);
      // Move the start to a fixed time, so records can use the times on a timing sheet.
      await db.competition.update({
        where: { id: competitionId },
        data: { startedAt: new Date(START) },
      });
    }

    async function official(name: string) {
      const number = freshNumber();
      const { body: invited } = await api()
        .post(`${base}/officials`)
        .set('Cookie', as)
        .send({ phoneNumber: number, gateId: gate(name) })
        .expect(201);
      const { cookie } = await signInByPhone(app, inbox, number);
      await api().post(`/me/assignments/${invited.id}/accept`).set('Cookie', cookie).expect(200);
      const record = (records: object[], gateId = gate(name)) =>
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
    /** Everything recorded when a horse is presented: presentation, heart rate and result. */
    const presented = (horse: string, hhmm: string, heartRate: number, result = 'PASS') => [
      rec(horse, 'PRESENTATION', hhmm),
      rec(horse, 'HEART_RATE', hhmm, { heartRate }),
      rec(horse, 'RESULT', hhmm, { result }),
    ];
    const standings = async () =>
      (await api().get(`/competitions/${competitionId}/standings`).expect(200)).body;
    const byHorse = (body: { standings: Row[] }) =>
      Object.fromEntries(body.standings.map((s) => [s.entry.horse.name.en.slice(-1), s])) as Record<
        string,
        Row
      >;

    return {
      competitionId,
      eventId: event.id as string,
      slug: event.slug as string,
      gate,
      horses,
      official,
      rec,
      presented,
      standings,
      byHorse,
      start: startNow,
      close,
      organiser: { as, base, details, cookie: as },
    };
  };
}
