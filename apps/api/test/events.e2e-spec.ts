import type { PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const text = (en: string) => ({ en, fr: `${en} (fr)`, ar: `${en} (ar)` });

type Overrides = Partial<{
  discipline: 'ENDURANCE' | 'SHOW_JUMPING' | 'RACING';
  governorate: string;
  status: 'ENTRIES_OPEN' | 'START_LISTS_OUT' | 'LIVE' | 'FINISHED';
}>;

const event = (slug: string, startsAt: string, endsAt?: string, overrides: Overrides = {}) => ({
  slug,
  name: text(`${slug} event`),
  venue: text(`${slug} venue`),
  governorate: 'tozeur',
  discipline: 'ENDURANCE' as const,
  level: text('CEI 2*'),
  detail: text('120 km'),
  startsAt: new Date(startsAt),
  endsAt: endsAt ? new Date(endsAt) : null,
  status: 'ENTRIES_OPEN' as const,
  ...overrides,
});

describe('GET /events', () => {
  let app: INestApplication;
  let db: PrismaClient;

  beforeAll(async () => {
    db = testDb();
    await resetDatabase(db);
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  beforeEach(() => db.event.deleteMany());

  it('lists the events in a date range, earliest first, with their text in all three languages', async () => {
    await db.event.createMany({
      data: [
        event('douz', '2026-12-26T05:00:00Z'),
        event('tozeur', '2026-12-07T06:00:00Z'),
        event('kairouan', '2027-01-09T06:30:00Z'),
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/events')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .expect(200);

    expect(res.body.map((e: { slug: string }) => e.slug)).toEqual(['tozeur', 'douz']);
    expect(res.body[0]).toMatchObject({
      slug: 'tozeur',
      name: { en: 'tozeur event', fr: 'tozeur event (fr)', ar: 'tozeur event (ar)' },
      governorate: 'tozeur',
      discipline: 'ENDURANCE',
      status: 'ENTRIES_OPEN',
      startsAt: '2026-12-07T06:00:00.000Z',
      endsAt: null,
    });
  });

  it('includes an event that began before the range and is still running in it', async () => {
    await db.event.createMany({
      data: [
        event('two-day-ride', '2026-11-30T06:00:00Z', '2026-12-01T16:00:00Z'),
        event('over-before', '2026-11-28T06:00:00Z', '2026-11-29T16:00:00Z'),
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/events')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .expect(200);

    expect(res.body.map((e: { slug: string }) => e.slug)).toEqual(['two-day-ride']);
  });

  it('reads the range as days in Tunisia (UTC+1), not UTC days', async () => {
    await db.event.createMany({
      data: [
        event('first-of-december-tunis', '2026-11-30T23:30:00Z'), // 1 Dec, 00:30 in Tunis
        event('first-of-january-tunis', '2026-12-31T23:30:00Z'), // 1 Jan, 00:30 in Tunis
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/events')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .expect(200);

    expect(res.body.map((e: { slug: string }) => e.slug)).toEqual(['first-of-december-tunis']);
  });

  it('rejects a missing or malformed date range', async () => {
    const server = app.getHttpServer();
    await request(server).get('/events').expect(400);
    await request(server).get('/events').query({ from: '2026-12-01', to: 'next week' }).expect(400);
  });

  describe('filters', () => {
    const december = { from: '2026-12-01', to: '2026-12-31' };
    const slugs = (body: { slug: string }[]) => body.map((e) => e.slug);

    beforeEach(() =>
      db.event.createMany({
        data: [
          event('tozeur', '2026-12-07T06:00:00Z', undefined, { status: 'LIVE' }),
          event('hammamet', '2026-12-12T13:30:00Z', undefined, {
            discipline: 'SHOW_JUMPING',
            governorate: 'nabeul',
            status: 'START_LISTS_OUT',
          }),
          event('carthage', '2026-12-13T14:10:00Z', undefined, {
            discipline: 'RACING',
            governorate: 'manouba',
          }),
          event('douz', '2026-12-26T05:00:00Z', undefined, { governorate: 'kebili' }),
          event('soukra', '2026-12-02T13:00:00Z', undefined, {
            discipline: 'SHOW_JUMPING',
            governorate: 'ariana',
            status: 'FINISHED',
          }),
        ],
      }),
    );

    it('narrows by discipline', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/events')
        .query({ ...december, discipline: 'SHOW_JUMPING' })
        .expect(200);
      expect(slugs(body)).toEqual(['soukra', 'hammamet']);
    });

    it('narrows by governorate', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/events')
        .query({ ...december, governorate: 'tozeur' })
        .expect(200);
      expect(slugs(body)).toEqual(['tozeur']);
    });

    it('narrows by one or more statuses', async () => {
      const server = app.getHttpServer();
      const live = await request(server)
        .get('/events')
        .query({ ...december, status: 'LIVE' })
        .expect(200);
      expect(slugs(live.body)).toEqual(['tozeur']);
      const upcoming = await request(server)
        .get('/events')
        .query({ ...december, status: ['LIVE', 'START_LISTS_OUT', 'ENTRIES_OPEN'] })
        .expect(200);
      expect(slugs(upcoming.body)).toEqual(['tozeur', 'hammamet', 'carthage', 'douz']);
    });

    it('combines filters', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/events')
        .query({ ...december, discipline: 'ENDURANCE', governorate: 'kebili' })
        .expect(200);
      expect(slugs(body)).toEqual(['douz']);
    });

    it('lists newest first when asked, for results', async () => {
      const { body } = await request(app.getHttpServer())
        .get('/events')
        .query({ ...december, order: 'desc' })
        .expect(200);
      expect(slugs(body)).toEqual(['douz', 'carthage', 'hammamet', 'tozeur', 'soukra']);
    });

    it('rejects unknown filter values', async () => {
      const server = app.getHttpServer();
      await request(server)
        .get('/events')
        .query({ ...december, discipline: 'POLO' })
        .expect(400);
      await request(server)
        .get('/events')
        .query({ ...december, status: 'CANCELLED' })
        .expect(400);
      await request(server)
        .get('/events')
        .query({ ...december, order: 'sideways' })
        .expect(400);
    });
  });
});
