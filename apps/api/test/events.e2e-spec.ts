import type { PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const text = (en: string) => ({ en, fr: `${en} (fr)`, ar: `${en} (ar)` });

const event = (slug: string, startsAt: string, endsAt?: string) => ({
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
});
