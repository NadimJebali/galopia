import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const db = testDb();
let app: INestApplication;
const api = () => request(app.getHttpServer());

/** A signed-up account and its session cookie. */
async function account(name: string, role?: string) {
  const email = `${name.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  const res = await api()
    .post('/api/auth/sign-up/email')
    .set('Origin', WEB)
    .send({ name, email, password: 'saddle-up-42' })
    .expect(200);
  // Arrange a role directly: the first admin is made from the command line, not through the API.
  if (role) await db.user.update({ where: { id: res.body.user.id }, data: { role } });
  return { id: res.body.user.id as string, email, cookie: res.get('Set-Cookie')! };
}
const roleOf = async (cookie: string[]) =>
  (await api().get('/api/auth/get-session').set('Cookie', cookie).expect(200)).body.user.role;

/** Tunisia's date N days from today. */
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

const anEvent = (overrides: object = {}) => ({
  name: {
    en: 'Sbeitla Spring Endurance',
    fr: 'Endurance de printemps de Sbeïtla',
    ar: 'تحمّل ربيع سبيطلة',
  },
  venue: {
    en: 'Sbeitla ruins course',
    fr: 'Parcours des ruines de Sbeïtla',
    ar: 'مسلك آثار سبيطلة',
  },
  governorate: 'kasserine',
  startDate: day(30),
  endDate: day(31),
  description: {
    en: 'Two days among the ruins.',
    fr: 'Deux jours parmi les ruines.',
    ar: 'يومان بين الآثار.',
  },
  competitions: [
    { discipline: 'ENDURANCE', class: 'CEI 2*', distanceKm: 120, startsAt: `${day(30)}T06:30` },
    { discipline: 'ENDURANCE', class: 'CEN', distanceKm: 80, startsAt: `${day(31)}T07:00` },
  ],
  ...overrides,
});

beforeAll(async () => {
  await resetDatabase(db);
  app = await createTestApp();
});
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('roles', () => {
  it('makes every new account a fan, whatever the sign-up form claims', async () => {
    const res = await api()
      .post('/api/auth/sign-up/email')
      .set('Origin', WEB)
      .send({
        name: 'Sneaky',
        email: `sneaky-${Date.now()}@example.com`,
        password: 'saddle-up-42',
        role: 'admin',
      });
    expect(res.body.user?.role ?? 'refused').not.toBe('admin');
    if (res.status === 200) expect(await roleOf(res.get('Set-Cookie')!)).toBe('fan');
  });

  it('lets only an admin grant and remove the organiser role', async () => {
    const admin = await account('Amira Admin', 'admin');
    const fan = await account('Farid Fan');
    const target = await account('Olfa Organiser');
    const grant = (who?: string[]) => {
      const req = api().put(`/admin/users/${target.id}/roles/organiser`);
      return who ? req.set('Cookie', who) : req;
    };

    await grant().expect(401);
    await grant(fan.cookie).expect(403);
    await grant(admin.cookie).expect(204);
    await grant(admin.cookie).expect(204); // granting twice changes nothing
    expect(await roleOf(target.cookie)).toBe('fan,organiser');

    await api()
      .delete(`/admin/users/${target.id}/roles/organiser`)
      .set('Cookie', fan.cookie)
      .expect(403);
    await api()
      .delete(`/admin/users/${target.id}/roles/organiser`)
      .set('Cookie', admin.cookie)
      .expect(204);
    expect(await roleOf(target.cookie)).toBe('fan');

    await api()
      .put('/admin/users/00000000-0000-0000-0000-000000000000/roles/organiser')
      .set('Cookie', admin.cookie)
      .expect(404);
    await api()
      .put(`/admin/users/${target.id}/roles/wizard`)
      .set('Cookie', admin.cookie)
      .expect(400);
  });

  it('lets an admin find accounts by name, email or phone number', async () => {
    const admin = await account('Amira Admin', 'admin');
    const someone = await account('Hedi Bouzid');
    await db.user.update({ where: { id: someone.id }, data: { phoneNumber: '+21655443322' } });

    for (const q of ['hedi bou', someone.email.slice(0, 12), '55443322']) {
      const { body } = await api()
        .get('/admin/users')
        .query({ q })
        .set('Cookie', admin.cookie)
        .expect(200);
      expect(body, q).toContainEqual(
        expect.objectContaining({ id: someone.id, name: 'Hedi Bouzid', roles: ['fan'] }),
      );
    }
    const fan = await account('Farid Fan');
    await api().get('/admin/users').query({ q: 'hedi' }).set('Cookie', fan.cookie).expect(403);
  });
});

describe('organisers and their events', () => {
  it('lets an organiser create an event with its competitions, which the calendar shows at once', async () => {
    const organiser = await account('Olfa Organiser', 'fan,organiser');
    const res = await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send(anEvent())
      .expect(201);
    expect(res.body).toMatchObject({
      name: anEvent().name,
      governorate: 'kasserine',
      startDate: day(30),
      endDate: day(31),
      status: 'ENTRIES_OPEN',
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 2*', distanceKm: 120, startsAt: `${day(30)}T06:30` },
        { discipline: 'ENDURANCE', class: 'CEN', distanceKm: 80, startsAt: `${day(31)}T07:00` },
      ],
    });

    const { body: calendar } = await api()
      .get('/events')
      .query({ from: day(31), to: day(31) })
      .expect(200);
    expect(calendar).toContainEqual(
      expect.objectContaining({
        id: res.body.id,
        name: anEvent().name,
        discipline: 'ENDURANCE',
        governorate: 'kasserine',
        isSample: false,
        level: { en: 'CEI 2* · CEN', fr: 'CEI 2* · CEN', ar: 'CEI 2* · CEN' },
        detail: { en: '120 km · 80 km', fr: '120 km · 80 km', ar: '120 كم · 80 كم' },
      }),
    );
  });

  it('refuses events from fans and visitors', async () => {
    const fan = await account('Farid Fan');
    await api().post('/organiser/events').send(anEvent()).expect(401);
    await api().post('/organiser/events').set('Cookie', fan.cookie).send(anEvent()).expect(403);
  });

  it('lets an organiser edit their event, keeping the competitions they keep', async () => {
    const organiser = await account('Olfa Organiser', 'fan,organiser');
    const { body: created } = await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send(anEvent())
      .expect(201);
    const [first] = created.competitions;

    const { body: edited } = await api()
      .put(`/organiser/events/${created.id}`)
      .set('Cookie', organiser.cookie)
      .send(
        anEvent({
          name: { ...anEvent().name, en: 'Sbeitla Endurance Classic' },
          competitions: [
            { ...first, distanceKm: 160, class: 'CEI 3*' },
            {
              discipline: 'ENDURANCE',
              class: 'Young horses',
              distanceKm: 40,
              startsAt: `${day(31)}T08:00`,
            },
          ],
        }),
      )
      .expect(200);
    expect(edited.name.en).toBe('Sbeitla Endurance Classic');
    expect(edited.competitions).toMatchObject([
      { id: first.id, class: 'CEI 3*', distanceKm: 160 },
      { class: 'Young horses', distanceKm: 40 },
    ]);

    const { body: reread } = await api()
      .get(`/organiser/events/${created.id}`)
      .set('Cookie', organiser.cookie)
      .expect(200);
    expect(reread).toEqual(edited);
  });

  it('keeps each organiser to their own events', async () => {
    const olfa = await account('Olfa Organiser', 'fan,organiser');
    const karim = await account('Karim Organiser', 'fan,organiser');
    const { body: olfas } = await api()
      .post('/organiser/events')
      .set('Cookie', olfa.cookie)
      .send(anEvent())
      .expect(201);

    await api().get(`/organiser/events/${olfas.id}`).set('Cookie', karim.cookie).expect(404);
    await api()
      .put(`/organiser/events/${olfas.id}`)
      .set('Cookie', karim.cookie)
      .send(anEvent())
      .expect(404);
    const { body: karims } = await api()
      .get('/organiser/events')
      .set('Cookie', karim.cookie)
      .expect(200);
    expect(karims.map((e: { id: string }) => e.id)).not.toContain(olfas.id);
    const { body: own } = await api()
      .get('/organiser/events')
      .set('Cookie', olfa.cookie)
      .expect(200);
    expect(own.map((e: { id: string }) => e.id)).toContain(olfas.id);
  });

  it('stops an organiser who loses the role from creating or editing', async () => {
    const admin = await account('Amira Admin', 'admin');
    const organiser = await account('Olfa Organiser', 'fan,organiser');
    const { body } = await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send(anEvent())
      .expect(201);
    await api()
      .delete(`/admin/users/${organiser.id}/roles/organiser`)
      .set('Cookie', admin.cookie)
      .expect(204);

    await api()
      .post('/organiser/events')
      .set('Cookie', organiser.cookie)
      .send(anEvent())
      .expect(403);
    await api()
      .put(`/organiser/events/${body.id}`)
      .set('Cookie', organiser.cookie)
      .send(anEvent())
      .expect(403);
  });

  it('rejects incomplete or inconsistent events', async () => {
    const organiser = await account('Olfa Organiser', 'fan,organiser');
    const post = (body: object) =>
      api().post('/organiser/events').set('Cookie', organiser.cookie).send(body);
    const bad = {
      'no Arabic name': anEvent({ name: { en: 'Sbeitla', fr: 'Sbeïtla', ar: '' } }),
      'unknown governorate': anEvent({ governorate: 'atlantis' }),
      'ends before it starts': anEvent({ startDate: day(31), endDate: day(30) }),
      'no competitions': anEvent({ competitions: [] }),
      'a competition outside the dates': anEvent({
        competitions: [
          { discipline: 'RACING', class: 'Maiden', distanceKm: 1.6, startsAt: `${day(40)}T15:00` },
        ],
      }),
      'a negative distance': anEvent({
        competitions: [
          { discipline: 'RACING', class: 'Maiden', distanceKm: -2, startsAt: `${day(30)}T15:00` },
        ],
      }),
    };
    for (const [why, body] of Object.entries(bad)) expect((await post(body)).status, why).toBe(400);
  });
});
