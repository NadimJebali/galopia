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

type Named = { id: string; name: { en: string; ar: string } };
type Page<T> = { items: T[]; total: number; next: number | null };

const LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
/** Names that sort one way in Latin letters and the other way in Arabic. */
const named = (i: number, count: number) => {
  const back = count - 1 - i;
  const ar = LETTERS[Math.floor(back / LETTERS.length)]! + LETTERS[back % LETTERS.length]!;
  const en = `H${String(i).padStart(3, '0')}`;
  return { name: { en, fr: en, ar }, nameKey: en.toLowerCase() };
};

/** Every page of a list, following `next`. */
async function allPages<T>(path: string, query: Record<string, string | number> = {}) {
  const pages: Page<T>[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const { body }: { body: Page<T> } = await api()
      .get(path)
      .query({ ...query, offset })
      .expect(200);
    pages.push(body);
    offset = body.next;
  }
  return pages;
}

describe('long lists come in pages', () => {
  it('horses come 30 at a time, in name order in the page’s language, filters holding across pages', async () => {
    const count = 65;
    await db.horse.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        ...named(i, count),
        governorate: i % 2 === 0 ? 'tozeur' : 'kebili',
      })),
    });

    const pages = await allPages<Named>('/horses');
    expect(pages.map((p) => p.items.length)).toEqual([30, 30, 5]);
    expect(pages.map((p) => p.next)).toEqual([30, 60, null]);
    expect(pages.every((p) => p.total === count)).toBe(true);
    const order = pages.flatMap((p) => p.items.map((h) => h.name.en));
    expect(order).toEqual(Array.from({ length: count }, (_, i) => named(i, count).name.en));

    // In Arabic, the order the names read in Arabic: here, the other way round.
    const arabic = await allPages<Named>('/horses', { lang: 'ar' });
    expect(arabic.flatMap((p) => p.items.map((h) => h.name.en))).toEqual(order.toReversed());

    // A filter holds on every page, and the count is of what matches.
    const tozeur = await allPages<Named & { governorate: string }>('/horses', {
      governorate: 'tozeur',
    });
    expect(tozeur.map((p) => p.items.length)).toEqual([30, 3]);
    expect(tozeur[0]!.total).toBe(33);
    expect(tozeur.flatMap((p) => p.items).every((h) => h.governorate === 'tozeur')).toBe(true);

    // A page asked for by size, within limits.
    const { body: ten } = await api().get('/horses').query({ limit: 10, offset: 60 }).expect(200);
    expect(ten.items.map((h: Named) => h.name.en)).toEqual(order.slice(60));
    expect(ten.next).toBeNull();
    // A last page that ends the list exactly has no next page.
    const { body: last } = await api().get('/horses').query({ limit: 5, offset: 60 }).expect(200);
    expect(last.items).toHaveLength(5);
    expect(last.next).toBeNull();
    await api().get('/horses').query({ limit: 101 }).expect(400);
    await api().get('/horses').query({ offset: -1 }).expect(400);
  });

  it('riders come 30 at a time, each with disciplines and entries counted in the database', async () => {
    const count = 34;
    await db.rider.createMany({ data: Array.from({ length: count }, (_, i) => named(i, count)) });
    // One of them entered in an endurance ride and a jumping class.
    const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
    const { body: event } = await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send({
        name: { en: 'Tozeur Ride', fr: 'Tozeur Ride', ar: 'توزر' },
        venue: { en: 'Tozeur', fr: 'Tozeur', ar: 'توزر' },
        governorate: 'tozeur',
        startDate: day(10),
        endDate: day(10),
        description: { en: '', fr: '', ar: '' },
        competitions: [
          {
            discipline: 'ENDURANCE',
            class: 'CEI 1*',
            distanceKm: 80,
            startsAt: `${day(10)}T07:00`,
          },
          {
            discipline: 'SHOW_JUMPING',
            class: '1.20 m',
            distanceKm: null,
            startsAt: `${day(10)}T15:00`,
          },
        ],
      })
      .expect(201);
    for (const [i, c] of (event.competitions as { id: string }[]).entries()) {
      await api()
        .post(`/organiser/events/${event.id}/competitions/${c.id}/entries`)
        .set('Cookie', organiser.cookie)
        .send({
          bib: null,
          rider: { name: 'H000' },
          horse: { name: `Mount ${i}` },
          club: null,
        })
        .expect(201);
    }

    const pages = await allPages<Named & { disciplines: string[]; entries: number }>('/riders');
    expect(pages.map((p) => p.items.length)).toEqual([30, 4]);
    expect(pages[0]!.total).toBe(count);
    expect(pages[0]!.items[0]).toMatchObject({
      name: { en: 'H000' },
      disciplines: ['ENDURANCE', 'SHOW_JUMPING'],
      entries: 2,
    });
    expect(pages[0]!.items[1]).toMatchObject({ disciplines: [], entries: 0 });
    const arabic = await allPages<Named>('/riders', { lang: 'ar' });
    expect(arabic[1]!.items.at(-1)!.name.en).toBe('H000');
  });

  it('an event’s change history shows the latest 100, then older ones', async () => {
    const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
    const { body: event } = await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send({
        name: { en: 'Tozeur Ride', fr: 'Tozeur Ride', ar: 'توزر' },
        venue: { en: 'Tozeur', fr: 'Tozeur', ar: 'توزر' },
        governorate: 'tozeur',
        startDate: day(10),
        endDate: day(10),
        description: { en: '', fr: '', ar: '' },
        competitions: [
          {
            discipline: 'ENDURANCE',
            class: 'CEI 1*',
            distanceKm: 80,
            startsAt: `${day(10)}T07:00`,
          },
        ],
      })
      .expect(201);
    // 129 more, older changes, all made together (so they share one moment).
    const start = Date.now() - 3_600_000;
    await db.change.createMany({
      data: Array.from({ length: 129 }, (_, i) => ({
        eventId: event.id,
        actorId: organiser.id,
        at: new Date(start),
        subject: 'EVENT' as const,
        subjectId: event.id,
        action: 'UPDATED' as const,
        after: { n: i },
      })),
    });
    const total = await db.change.count({ where: { eventId: event.id } });
    expect(total).toBeGreaterThan(129);
    const path = `/organiser/events/${event.id}/changes`;
    const get = (query = {}) =>
      api().get(path).query(query).set('Cookie', organiser.cookie).expect(200);
    const { body: latest } = await get();
    expect(latest.items).toHaveLength(100);
    expect(latest.next).toEqual(expect.any(String));
    const { body: older } = await get({ before: latest.next });
    expect(older.items).toHaveLength(total - 100);
    expect(older.next).toBeNull();
    // Newest first, each change once.
    const all = [...latest.items, ...older.items] as { id: string; at: string }[];
    expect(new Set(all.map((c) => c.id)).size).toBe(total);
    const times = all.map((c) => Date.parse(c.at));
    expect(times).toEqual(times.toSorted((a, b) => b - a));
    // Within a moment, a steady order: by id, newest first.
    const together = all.filter((c) => c.at === new Date(start).toISOString()).map((c) => c.id);
    expect(together).toEqual(together.toSorted().toReversed());
    expect(all.at(-1)!.at).toBe(new Date(start).toISOString());
  });
});
