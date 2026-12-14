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

type Named = { id: string; name: { en: string } };
type Entry = { id: string; rider: Named; horse: Named };

/**
 * An organiser's one-day endurance event a number of days away, with the given pairs entered
 * (horse and rider names). Returns the event and its entries by horse name.
 */
async function meeting(name: string, inDays: number, pairs: [string, string][] = []) {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', organiser.cookie)
    .send({
      name: { en: name, fr: name, ar: name },
      venue: { en: 'Tozeur', fr: 'Tozeur', ar: 'توزر' },
      governorate: name.includes('Douz') ? 'kebili' : 'tozeur',
      startDate: day(inDays),
      endDate: day(inDays),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        {
          discipline: 'ENDURANCE',
          class: 'CEI 1*',
          distanceKm: 80,
          startsAt: `${day(inDays)}T07:00`,
        },
      ],
    })
    .expect(201);
  const base = `/organiser/events/${event.id}/competitions/${event.competitions[0].id}/entries`;
  const entries: Record<string, Entry> = {};
  for (const [horse, rider] of pairs) {
    const { body } = await api()
      .post(base)
      .set('Cookie', organiser.cookie)
      .send({
        bib: null,
        rider: { name: rider, licence: `L-${rider}` },
        horse: { name: horse, passport: `TUN-F ${horse}` },
        club: { name: 'Club Hippique de Tozeur' },
      })
      .expect(201);
    entries[horse] = body;
  }
  const withdraw = (horse: string) =>
    api()
      .patch(`${base}/${entries[horse]!.id}`)
      .set('Cookie', organiser.cookie)
      .send({ status: 'WITHDRAWN' })
      .expect(200);
  return { event: event as { id: string; slug: string }, entries, withdraw };
}

describe('follows', () => {
  it('a signed-in fan follows and unfollows events, horses and riders, and lists them', async () => {
    const soon = await meeting('Tozeur Spring Ride', 10, [['Antar', 'Fares Hamdi']]);
    const later = await meeting('Douz Desert Ride', 40);
    const past = await meeting('Kairouan Winter Ride', 20);
    // Finished: as if its rides had run and closed.
    await db.event.update({
      where: { id: past.event.id },
      data: { status: 'FINISHED', startsAt: new Date(Date.now() - 20 * 86_400_000) },
    });
    const antar = soon.entries.Antar!.horse.id;
    const fares = soon.entries.Antar!.rider.id;
    const fan = await account(app, db, 'Mona Fan', 'fan');
    const me = (method: 'get' | 'put' | 'delete', path = '') =>
      api()[method](`/me/follows${path}`).set('Cookie', fan.cookie);

    // Signed out, nothing to follow with.
    await api().put(`/me/follows/horse/${antar}`).expect(401);
    await api().get('/me/follows').expect(401);

    expect((await me('get', `/horse/${antar}`).expect(200)).body).toEqual({ following: false });
    expect((await me('put', `/horse/${antar}`).expect(200)).body).toEqual({ following: true });
    // Following again changes nothing.
    await me('put', `/horse/${antar}`).expect(200);
    expect((await me('get', `/horse/${antar}`).expect(200)).body).toEqual({ following: true });
    await me('put', `/rider/${fares}`).expect(200);
    for (const e of [later, past, soon]) await me('put', `/event/${e.event.id}`).expect(200);

    // Only what exists can be followed.
    await me('put', `/horse/${fares}`).expect(404);
    await me('put', `/event/${antar}`).expect(404);
    await me('put', `/club/${antar}`).expect(400);

    const { body: following } = await me('get').expect(200);
    // Upcoming events soonest first, then finished ones, most recent first.
    expect(following.events.map((e: { slug: string }) => e.slug)).toEqual([
      soon.event.slug,
      later.event.slug,
      past.event.slug,
    ]);
    expect(following.horses).toMatchObject([
      {
        id: antar,
        name: { en: 'Antar' },
        discipline: 'ENDURANCE',
        club: { en: 'Club Hippique de Tozeur' },
      },
    ]);
    expect(following.riders).toMatchObject([
      { id: fares, name: { en: 'Fares Hamdi' }, disciplines: ['ENDURANCE'] },
    ]);

    // Each account follows its own.
    const other = await account(app, db, 'Sami Fan', 'fan');
    expect((await api().get('/me/follows').set('Cookie', other.cookie).expect(200)).body).toEqual({
      events: [],
      horses: [],
      riders: [],
    });

    await me('delete', `/horse/${antar}`).expect(204);
    await me('delete', `/horse/${antar}`).expect(204);
    await me('delete', `/event/${later.event.id}`).expect(204);
    const { body: after } = await me('get').expect(200);
    expect(after.horses).toEqual([]);
    expect(after.events.map((e: { slug: string }) => e.slug)).toEqual([
      soon.event.slug,
      past.event.slug,
    ]);
  });

  it('an account follows at most 500 things', async () => {
    const fan = await account(app, db, 'Mona Fan', 'fan');
    const { entries } = await meeting('Tozeur Spring Ride', 10, [['Antar', 'Fares Hamdi']]);
    const horses = await db.horse.createManyAndReturn({
      data: Array.from({ length: 500 }, (_, i) => ({
        name: { en: `Horse ${i}`, fr: `Horse ${i}`, ar: `Horse ${i}` },
        nameKey: `horse ${i}`,
      })),
    });
    await db.follow.createMany({
      data: horses.map((h) => ({ userId: fan.id, horseId: h.id })),
    });
    const { body } = await api()
      .put(`/me/follows/rider/${entries.Antar!.rider.id}`)
      .set('Cookie', fan.cookie)
      .expect(409);
    expect(body.message).toMatch(/500/);
    // Following something already followed is still fine.
    await api().put(`/me/follows/horse/${horses[0]!.id}`).set('Cookie', fan.cookie).expect(200);
  });

  it('says where each followed horse rides next', async () => {
    const withdrawn = await meeting('Nefta Ride', 5, [['Antar', 'Fares Hamdi']]);
    const soon = await meeting('Tozeur Spring Ride', 10, [['Antar', 'Fares Hamdi']]);
    await meeting('Douz Desert Ride', 40, [['Antar', 'Fares Hamdi']]);
    const past = await meeting('Kairouan Winter Ride', 2, [['Baraka', 'Salma Trabelsi']]);
    const called = await meeting('Sbeitla Ride', 3, [['Baraka', 'Salma Trabelsi']]);
    await withdrawn.withdraw('Antar');
    // Baraka's ride has been run and closed, though its event goes on...
    await db.competition.updateMany({
      where: { eventId: past.event.id },
      data: { status: 'CLOSED' },
    });
    // ...and its other event was called off: marked finished, its ride never run.
    await db.event.update({ where: { id: called.event.id }, data: { status: 'FINISHED' } });
    const fan = await account(app, db, 'Mona Fan', 'fan');
    for (const horse of [soon.entries.Antar!.horse.id, past.entries.Baraka!.horse.id]) {
      await api().put(`/me/follows/horse/${horse}`).set('Cookie', fan.cookie).expect(200);
    }

    const { body } = await api().get('/me/follows').set('Cookie', fan.cookie).expect(200);
    expect(body.horses).toMatchObject([
      {
        name: { en: 'Antar' },
        // Not the nearer ride it was withdrawn from, nor the later one.
        next: {
          slug: soon.event.slug,
          name: { en: 'Tozeur Spring Ride' },
          startsAt: new Date(`${day(10)}T06:00:00Z`).toISOString(),
        },
      },
      { name: { en: 'Baraka' }, next: null },
    ]);
  });
});

describe('the calendar of what you follow', () => {
  it('lists the events followed, and those where a followed horse or rider is entered, saying why', async () => {
    const followed = await meeting('Tozeur Spring Ride', 10);
    const horse = await meeting('Douz Desert Ride', 12, [['Antar', 'Fares Hamdi']]);
    const rider = await meeting('Nefta Oasis Ride', 14, [['Saqr', 'Bilel Arfaoui']]);
    const neither = await meeting('Gafsa Ride', 16, [['Shams', 'Moez Jlassi']]);
    const withdrawn = await meeting('Tamerza Ride', 18, [['Antar', 'Aymen Toumi']]);
    await withdrawn.withdraw('Antar');
    const fan = await account(app, db, 'Mona Fan', 'fan');
    const follow = (kind: string, id: string) =>
      api().put(`/me/follows/${kind}/${id}`).set('Cookie', fan.cookie).expect(200);
    await follow('event', followed.event.id);
    await follow('horse', horse.entries.Antar!.horse.id);
    await follow('rider', rider.entries.Saqr!.rider.id);

    const calendar = (query: Record<string, string> = {}) =>
      api()
        .get('/me/calendar')
        .query({ from: day(0), to: day(60), ...query })
        .set('Cookie', fan.cookie)
        .expect(200);
    const { body: events } = await calendar();
    expect(events).toMatchObject([
      { slug: followed.event.slug, because: { event: true, horses: [], riders: [] } },
      { slug: horse.event.slug, because: { event: false, horses: [{ en: 'Antar' }], riders: [] } },
      {
        slug: rider.event.slug,
        because: { event: false, horses: [], riders: [{ en: 'Bilel Arfaoui' }] },
      },
    ]);
    expect(events.map((e: { slug: string }) => e.slug)).not.toContain(neither.event.slug);

    // The calendar's other filters still apply.
    const { body: inKebili } = await calendar({ governorate: 'kebili' });
    expect(inKebili.map((e: { slug: string }) => e.slug)).toEqual([horse.event.slug]);
    const { body: finished } = await calendar({ status: 'FINISHED' });
    expect(finished).toEqual([]);

    await api()
      .get('/me/calendar')
      .query({ from: day(0), to: day(60) })
      .expect(401);
  });
});
