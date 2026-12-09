import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { freshNumber, signInByPhone, smsInbox } from './support/phone.js';

const db = testDb();
const inbox = smsInbox();
let app: INestApplication;
const api = () => request(app.getHttpServer());

/**
 * An organiser's 80 km ride with a checkpoint at 20 km, a vet gate at 40 km and the finish,
 * and one entry; `path` builds its officials routes.
 */
async function rideWithGates(name = 'Olfa Organiser') {
  const organiser = await account(app, db, name, 'fan,organiser');
  const as = organiser.cookie;
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', as)
    .send({
      name: { en: 'Nefta Oasis Ride', fr: 'Raid de l’oasis de Nefta', ar: 'رحلة واحة نفطة' },
      venue: { en: 'Nefta', fr: 'Nefta', ar: 'نفطة' },
      governorate: 'tozeur',
      startDate: day(40),
      endDate: day(40),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 1*', distanceKm: 80, startsAt: `${day(40)}T07:00` },
      ],
    })
    .expect(201);
  const ride = event.competitions[0];
  const competition = `/organiser/events/${event.id}/competitions/${ride.id}`;
  const { body: course } = await api()
    .put(`${competition}/course`)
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
  const [checkpoint, vetGate, finish] = course.gates as { id: string; kind: string }[];
  await api()
    .post(`${competition}/entries`)
    .set('Cookie', as)
    .send({
      bib: 14,
      rider: { name: 'Amine Ferchichi' },
      horse: { name: 'Najm El Sahel' },
      club: null,
    })
    .expect(201);
  const path = (rest = '') => `${competition}/officials${rest}`;
  return { event, ride, gates: { checkpoint, vetGate, finish }, path, as };
}

const invite = (
  r: Awaited<ReturnType<typeof rideWithGates>>,
  phoneNumber: string,
  gateId: string,
) => api().post(r.path()).set('Cookie', r.as).send({ phoneNumber, gateId });

beforeAll(async () => {
  app = await createTestApp({ sms: inbox.sms });
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('inviting officials', () => {
  it('texts the invited number, and shows the gate as invited but not yet covered', async () => {
    const ride = await rideWithGates();
    const number = freshNumber();

    const { body: official } = await invite(ride, number, ride.gates.vetGate!.id).expect(201);
    expect(official).toMatchObject({ phoneNumber: number, status: 'INVITED', name: null });
    expect(inbox.latestTo(number)).toMatch(/Nefta Oasis Ride/);
    expect(inbox.latestTo(number)).toMatch(/http:\/\/localhost:3000\/officials/);

    const { body } = await api().get(ride.path()).set('Cookie', ride.as).expect(200);
    expect(body.gates.map((g: { kind: string }) => g.kind)).toEqual([
      'CHECKPOINT',
      'VET_GATE',
      'FINISH',
    ]);
    expect(body.gates[1]).toMatchObject({
      id: ride.gates.vetGate!.id,
      covered: false,
      officials: [{ id: official.id, phoneNumber: number, status: 'INVITED' }],
    });
    expect(body.gates[0]).toMatchObject({ covered: false, officials: [] });
  });

  it('refuses a number that is not Tunisian, a gate of another competition, and a second invitation for the same number', async () => {
    const ride = await rideWithGates();
    const other = await rideWithGates('Other Organiser');
    const number = freshNumber();

    await invite(ride, '+33612345678', ride.gates.vetGate!.id).expect(400);
    await invite(ride, number, other.gates.vetGate!.id).expect(404);
    await invite(ride, number, ride.gates.vetGate!.id).expect(201);
    await invite(ride, number, ride.gates.finish!.id).expect(409);
  });

  it('is only for the event’s organiser', async () => {
    const ride = await rideWithGates();
    const other = await rideWithGates('Other Organiser');
    await api().get(ride.path()).set('Cookie', other.as).expect(404);
    await api()
      .post(ride.path())
      .set('Cookie', other.as)
      .send({ phoneNumber: freshNumber(), gateId: ride.gates.vetGate!.id })
      .expect(404);
  });
});

describe('accepting an invitation', () => {
  it('shows the invitation to whoever signs in with the number; accepting makes them the gate’s official', async () => {
    const ride = await rideWithGates();
    const number = freshNumber();
    const { body: invited } = await invite(ride, number, ride.gates.vetGate!.id).expect(201);

    const official = await signInByPhone(app, inbox, number);
    const { body: mine } = await api()
      .get('/me/assignments')
      .set('Cookie', official.cookie)
      .expect(200);
    expect(mine).toMatchObject([
      {
        id: invited.id,
        status: 'INVITED',
        event: { slug: ride.event.slug, name: { en: 'Nefta Oasis Ride' } },
        competition: { id: ride.ride.id, class: 'CEI 1*', distanceKm: 80 },
        gate: { id: ride.gates.vetGate!.id, kind: 'VET_GATE', distanceKm: 40 },
      },
    ]);

    await api()
      .post(`/me/assignments/${invited.id}/accept`)
      .set('Cookie', official.cookie)
      .expect(200);
    const { body: after } = await api()
      .get('/me/assignments')
      .set('Cookie', official.cookie)
      .expect(200);
    expect(after).toMatchObject([{ id: invited.id, status: 'ACCEPTED' }]);
    const user = await db.user.findUniqueOrThrow({ where: { id: official.id } });
    expect(user.role.split(',')).toContain('official');

    const { body } = await api().get(ride.path()).set('Cookie', ride.as).expect(200);
    expect(body.gates[1]).toMatchObject({
      covered: true,
      officials: [{ status: 'ACCEPTED', name: number }],
    });
    expect(body.gates[0].covered).toBe(false);
    expect(body.gates[2].covered).toBe(false);
  });

  it('cannot be seen or accepted from another number', async () => {
    const ride = await rideWithGates();
    const { body: invited } = await invite(ride, freshNumber(), ride.gates.vetGate!.id).expect(201);
    const stranger = await signInByPhone(app, inbox, freshNumber());

    const { body } = await api().get('/me/assignments').set('Cookie', stranger.cookie).expect(200);
    expect(body).toEqual([]);
    await api()
      .post(`/me/assignments/${invited.id}/accept`)
      .set('Cookie', stranger.cookie)
      .expect(404);
    await api().post(`/me/assignments/${invited.id}/accept`).expect(401);
  });
});

describe('an official’s access', () => {
  it('opens their own gate, with the horses entered, and no other gate or competition', async () => {
    const ride = await rideWithGates();
    const other = await rideWithGates('Other Organiser');
    const number = freshNumber();
    const { body: invited } = await invite(ride, number, ride.gates.vetGate!.id).expect(201);
    await invite(other, number, other.gates.vetGate!.id).expect(201);
    const official = await signInByPhone(app, inbox, number);
    const gate = (r: typeof ride, gateId: string) =>
      api()
        .get(`/official/competitions/${r.ride.id}/gates/${gateId}`)
        .set('Cookie', official.cookie);

    await gate(ride, ride.gates.vetGate!.id).expect(404); // invited, not yet accepted
    await api()
      .post(`/me/assignments/${invited.id}/accept`)
      .set('Cookie', official.cookie)
      .expect(200);

    const { body } = await gate(ride, ride.gates.vetGate!.id).expect(200);
    expect(body).toMatchObject({
      event: { name: { en: 'Nefta Oasis Ride' } },
      competition: { id: ride.ride.id, class: 'CEI 1*' },
      gate: { id: ride.gates.vetGate!.id, kind: 'VET_GATE', distanceKm: 40 },
      entries: [
        {
          bib: 14,
          rider: { name: { en: 'Amine Ferchichi' } },
          horse: { name: { en: 'Najm El Sahel' } },
        },
      ],
    });
    await gate(ride, ride.gates.finish!.id).expect(404);
    await gate(other, other.gates.vetGate!.id).expect(404); // invited there, never accepted
  });
});

describe('removing an official', () => {
  it('ends their access, and their official role with their last assignment', async () => {
    const ride = await rideWithGates();
    const number = freshNumber();
    const { body: invited } = await invite(ride, number, ride.gates.vetGate!.id).expect(201);
    const official = await signInByPhone(app, inbox, number);
    await api()
      .post(`/me/assignments/${invited.id}/accept`)
      .set('Cookie', official.cookie)
      .expect(200);

    await api()
      .delete(ride.path(`/${invited.id}`))
      .set('Cookie', ride.as)
      .expect(204);
    await api()
      .get(`/official/competitions/${ride.ride.id}/gates/${ride.gates.vetGate!.id}`)
      .set('Cookie', official.cookie)
      .expect(404);
    const { body } = await api().get('/me/assignments').set('Cookie', official.cookie).expect(200);
    expect(body).toEqual([]);
    const user = await db.user.findUniqueOrThrow({ where: { id: official.id } });
    expect(user.role.split(',')).not.toContain('official');
    const { body: officials } = await api().get(ride.path()).set('Cookie', ride.as).expect(200);
    expect(officials.gates[1]).toMatchObject({ covered: false, officials: [] });

    await api()
      .delete(ride.path(`/${invited.id}`))
      .set('Cookie', ride.as)
      .expect(404);
  });

  it('leaves an official their other gates', async () => {
    const ride = await rideWithGates();
    const other = await rideWithGates('Other Organiser');
    const number = freshNumber();
    const { body: here } = await invite(ride, number, ride.gates.vetGate!.id).expect(201);
    const { body: there } = await invite(other, number, other.gates.finish!.id).expect(201);
    const official = await signInByPhone(app, inbox, number);
    for (const { id } of [here, there])
      await api().post(`/me/assignments/${id}/accept`).set('Cookie', official.cookie).expect(200);

    await api()
      .delete(ride.path(`/${here.id}`))
      .set('Cookie', ride.as)
      .expect(204);
    await api()
      .get(`/official/competitions/${other.ride.id}/gates/${other.gates.finish!.id}`)
      .set('Cookie', official.cookie)
      .expect(200);
    const user = await db.user.findUniqueOrThrow({ where: { id: official.id } });
    expect(user.role.split(',')).toContain('official');
  });

  it('happens with the gate, when the organiser removes it from the course', async () => {
    const ride = await rideWithGates();
    await invite(ride, freshNumber(), ride.gates.checkpoint!.id).expect(201);
    await api()
      .put(`/organiser/events/${ride.event.id}/competitions/${ride.ride.id}/course`)
      .set('Cookie', ride.as)
      .send({
        loops: [
          { distanceKm: 40, restMinutes: 40 },
          { distanceKm: 40, restMinutes: 0 },
        ],
        checkpoints: [],
        rules: { heartRateLimit: 64, presentationMinutes: 15 },
      })
      .expect(200);
    const { body } = await api().get(ride.path()).set('Cookie', ride.as).expect(200);
    expect(body.gates.flatMap((g: { officials: unknown[] }) => g.officials)).toEqual([]);
  });
});
