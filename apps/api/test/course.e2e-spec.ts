import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const db = testDb();
let app: INestApplication;
const api = () => request(app.getHttpServer());

/** An event with a 120 km endurance ride and a show-jumping class, created by its organiser. */
async function eventWithRide() {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', organiser.cookie)
    .send({
      name: { en: 'Tozeur Winter Ride', fr: 'Raid d’hiver de Tozeur', ar: 'رحلة شتاء توزر' },
      venue: { en: 'Chott el Djerid', fr: 'Chott el-Djérid', ar: 'شط الجريد' },
      governorate: 'tozeur',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 2*', distanceKm: 120, startsAt: `${day(30)}T07:00` },
        {
          discipline: 'SHOW_JUMPING',
          class: '1.20 m',
          distanceKm: null,
          startsAt: `${day(30)}T15:00`,
        },
      ],
    })
    .expect(201);
  const [ride, jumping] = event.competitions;
  const path = (competitionId = ride.id) =>
    `/organiser/events/${event.id}/competitions/${competitionId}/course`;
  return { organiser, event, ride, jumping, path };
}

/** The prototype's Tozeur course: 40 + 30 + 30 + 20 km, with a checkpoint at 20 km. */
const tozeurCourse = {
  loops: [
    { distanceKm: 40, restMinutes: 40 },
    { distanceKm: 30, restMinutes: 40 },
    { distanceKm: 30, restMinutes: 30 },
    { distanceKm: 20, restMinutes: 0 },
  ],
  checkpoints: [{ distanceKm: 20 }],
  rules: { heartRateLimit: 64, presentationMinutes: 15 },
};

beforeAll(async () => {
  await resetDatabase(db);
  app = await createTestApp();
});
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('an endurance competition’s course and rules', () => {
  it('starts from the documented default rules, with no course yet', async () => {
    const { organiser, path } = await eventWithRide();
    const { body } = await api().get(path()).set('Cookie', organiser.cookie).expect(200);
    expect(body).toMatchObject({
      distanceKm: 120,
      rules: { heartRateLimit: 64, presentationMinutes: 15 },
      defaults: { heartRateLimit: 64, presentationMinutes: 15, restMinutes: 40 },
      loops: [],
      gates: [],
    });
  });

  it('places a vet gate at the end of each loop, the finish at the end, and checkpoints between', async () => {
    const { organiser, path } = await eventWithRide();
    const { body } = await api()
      .put(path())
      .set('Cookie', organiser.cookie)
      .send(tozeurCourse)
      .expect(200);

    expect(body.loops).toMatchObject([
      { number: 1, distanceKm: 40, fromKm: 0, toKm: 40, restMinutes: 40 },
      { number: 2, distanceKm: 30, fromKm: 40, toKm: 70, restMinutes: 40 },
      { number: 3, distanceKm: 30, fromKm: 70, toKm: 100, restMinutes: 30 },
      { number: 4, distanceKm: 20, fromKm: 100, toKm: 120, restMinutes: 0 },
    ]);
    expect(body.gates).toMatchObject([
      { kind: 'CHECKPOINT', distanceKm: 20, loop: 1 },
      { kind: 'VET_GATE', distanceKm: 40, loop: 1 },
      { kind: 'VET_GATE', distanceKm: 70, loop: 2 },
      { kind: 'VET_GATE', distanceKm: 100, loop: 3 },
      { kind: 'FINISH', distanceKm: 120, loop: 4 },
    ]);
    const { body: reread } = await api().get(path()).set('Cookie', organiser.cookie).expect(200);
    expect(reread).toEqual(body);
  });

  it('keeps each gate’s identity when the course is edited, as long as its loop or checkpoint stays', async () => {
    const { organiser, path } = await eventWithRide();
    const { body: first } = await api()
      .put(path())
      .set('Cookie', organiser.cookie)
      .send(tozeurCourse)
      .expect(200);
    const gateAt = (course: { gates: { distanceKm: number; id: string }[] }, km: number) =>
      course.gates.find((g) => g.distanceKm === km)!.id;

    // Loop 2 grows by 5 km and loop 3 shrinks by 5; the checkpoint moves to 25 km.
    const { body: second } = await api()
      .put(path())
      .set('Cookie', organiser.cookie)
      .send({
        ...tozeurCourse,
        loops: first.loops.map(
          (l: { id: string; distanceKm: number; restMinutes: number }, i: number) => ({
            id: l.id,
            distanceKm: [40, 35, 25, 20][i],
            restMinutes: l.restMinutes,
          }),
        ),
        checkpoints: [{ id: first.gates[0].id, distanceKm: 25 }],
      })
      .expect(200);
    expect(gateAt(second, 75)).toBe(gateAt(first, 70)); // vet gate 2 moved with its loop
    expect(gateAt(second, 25)).toBe(gateAt(first, 20)); // the checkpoint moved
    expect(gateAt(second, 120)).toBe(gateAt(first, 120));
  });

  it('rejects a course that does not fit the competition', async () => {
    const { organiser, path, jumping } = await eventWithRide();
    const put = (body: object, competition?: string) =>
      api().put(path(competition)).set('Cookie', organiser.cookie).send(body);
    const bad: Record<string, object> = {
      'loops adding up to 110 of 120 km': { ...tozeurCourse, loops: tozeurCourse.loops.slice(1) },
      'a checkpoint beyond the finish': { ...tozeurCourse, checkpoints: [{ distanceKm: 130 }] },
      'a checkpoint on a vet gate': { ...tozeurCourse, checkpoints: [{ distanceKm: 40 }] },
      'two checkpoints at the same place': {
        ...tozeurCourse,
        checkpoints: [{ distanceKm: 20 }, { distanceKm: 20 }],
      },
      'a rest after the finish': {
        ...tozeurCourse,
        loops: [...tozeurCourse.loops.slice(0, 3), { distanceKm: 20, restMinutes: 10 }],
      },
      'a heart-rate limit of 120': {
        ...tozeurCourse,
        rules: { heartRateLimit: 120, presentationMinutes: 15 },
      },
      'no loops': { ...tozeurCourse, loops: [] },
    };
    for (const [why, body] of Object.entries(bad)) {
      const res = await put(body);
      expect(res.status, why).toBe(400);
    }
    const res = await put(tozeurCourse, jumping.id);
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Only endurance competitions have a course');
  });

  it('is only for the event’s own organiser', async () => {
    const { path } = await eventWithRide();
    const other = await account(app, db, 'Karim Organiser', 'fan,organiser');
    const fan = await account(app, db, 'Farid Fan');
    await api().get(path()).set('Cookie', other.cookie).expect(404);
    await api().put(path()).set('Cookie', other.cookie).send(tozeurCourse).expect(404);
    await api().put(path()).set('Cookie', fan.cookie).send(tozeurCourse).expect(403);
    await api().put(path()).send(tozeurCourse).expect(401);
  });
});

describe('the public event page', () => {
  it('shows an event, its competitions, and each endurance course with its rules', async () => {
    const { organiser, event, path } = await eventWithRide();
    await api().put(path()).set('Cookie', organiser.cookie).send(tozeurCourse).expect(200);

    const { body } = await api().get(`/events/${event.slug}`).expect(200);
    expect(body).toMatchObject({
      slug: event.slug,
      name: event.name,
      governorate: 'tozeur',
      competitions: [
        {
          discipline: 'ENDURANCE',
          class: 'CEI 2*',
          course: {
            rules: { heartRateLimit: 64, presentationMinutes: 15 },
            loops: [{ toKm: 40 }, { toKm: 70 }, { toKm: 100 }, { toKm: 120 }],
          },
        },
        { discipline: 'SHOW_JUMPING', class: '1.20 m', course: null },
      ],
    });
    expect(body.competitions[0].course.gates).toHaveLength(5);
  });

  it('answers 404 for an event that does not exist', async () => {
    await api().get('/events/no-such-event').expect(404);
  });
});
