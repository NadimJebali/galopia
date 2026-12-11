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

type Result = {
  position: number | null;
  outcome: string;
  margin: string | null;
  lengths: number | null;
  time: number | null;
  behind: number | null;
};
type Runner = {
  entry: { id: string; bib: number; horse: { id: string; name: { en: string } } };
  trainer: string | null;
  draw: number | null;
  weightKg: number | null;
  rating: number | null;
  silks: { colour: string; secondColour: string | null; pattern: string } | null;
  form: string[];
  result: Result | null;
};

const HORSES = ['Antar', 'Saqr', 'Shams', 'Mabrouk', 'Fajr', 'Dhahab'];

/** An organiser's race meeting: races at the given hours, each with the six horses. */
async function meeting(races: string[] = ['15:10']) {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const as = organiser.cookie;
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', as)
    .send({
      name: { en: 'Ksar Saïd Autumn Meeting', fr: 'Réunion d’automne', ar: 'اجتماع الخريف' },
      venue: { en: 'Ksar Saïd racecourse', fr: 'Hippodrome de Ksar Saïd', ar: 'قصر السعيد' },
      governorate: 'manouba',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: races.map((time, i) => ({
        discipline: 'RACING',
        class: `Race ${i + 1}`,
        startsAt: `${day(30)}T${time}`,
      })),
    })
    .expect(201);
  const races_ = [];
  for (const competition of event.competitions as { id: string }[]) {
    const base = `/organiser/events/${event.id}/competitions/${competition.id}`;
    const horses: Record<string, string> = {};
    for (const [i, name] of HORSES.entries()) {
      const { body } = await api()
        .post(`${base}/entries`)
        .set('Cookie', as)
        .send({
          bib: i + 1,
          rider: { name: `Jockey ${name}`, licence: `J-${name}` },
          horse: { name, passport: `TUN-R ${name}` },
          club: null,
        })
        .expect(201);
      horses[name] = body.id;
    }
    const start = () => api().post(`${base}/start`).set('Cookie', as).expect(200);
    const close = () => api().post(`${base}/close`).set('Cookie', as).expect(200);
    const result = (runners: object[]) =>
      api().put(`${base}/race-result`).set('Cookie', as).send({ runners });
    const view = async () =>
      (await api().get(`/competitions/${competition.id}/race`).expect(200)).body;
    const byHorse = async () =>
      Object.fromEntries(
        ((await view()).runners as Runner[]).map((r) => [r.entry.horse.name.en, r]),
      ) as Record<string, Runner>;
    races_.push({ id: competition.id, base, horses, start, close, result, view, byHorse });
  }
  return { as, event, races: races_ };
}

const finished = (entryId: string, rest: object = {}) => ({
  entryId,
  outcome: 'FINISHED',
  ...rest,
});

describe('the race card', () => {
  it('an organiser sets the race’s distance and going, and each runner’s trainer, draw, weight, rating and silks', async () => {
    const { as, event, races } = await meeting();
    const [race] = races;
    const card = (runners: object[]) =>
      api()
        .put(`${race!.base}/race-card`)
        .set('Cookie', as)
        .send({ distanceM: 1600, going: 'GOOD_TO_FIRM', runners });
    const runners = HORSES.map((name, i) => ({
      entryId: race!.horses[name],
      trainer: i % 2 ? 'Hatem Ben Romdhane' : 'Mounir Bey',
      draw: 6 - i,
      weightKg: 58 - i / 2,
      rating: i === 5 ? null : 92 - i,
      silks: { colour: '#B8302A', secondColour: '#F0E6D3', pattern: 'HOOP' },
    }));
    await card(runners).expect(200);
    const view = await race!.view();
    expect(view).toMatchObject({ status: 'SCHEDULED', distanceM: 1600, going: 'GOOD_TO_FIRM' });
    // Listed by number before the race; no form yet.
    expect((view.runners as Runner[]).map((r) => r.entry.bib)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(view.runners[1]).toMatchObject({
      trainer: 'Hatem Ben Romdhane',
      draw: 5,
      weightKg: 57.5,
      rating: 91,
      silks: { colour: '#B8302A', pattern: 'HOOP' },
      form: [],
      result: null,
    });

    // Every runner once, each in its own stall, carrying a weight in half kilograms.
    await card(runners.slice(1)).expect(400);
    await card(runners.map((r, i) => (i === 1 ? { ...r, draw: 6 } : r))).expect(400);
    await card(runners.map((r, i) => (i === 1 ? { ...r, weightKg: 57.3 } : r))).expect(400);

    const {
      body: { items: changes },
    } = await api().get(`/organiser/events/${event.id}/changes`).set('Cookie', as).expect(200);
    expect(changes[0]).toMatchObject({ subject: 'COMPETITION', action: 'UPDATED' });
  });
});

describe('results', () => {
  it('the finishing order places the runners, dead heats sharing a place, with the distances between them', async () => {
    const { races } = await meeting();
    const race = races[0]!;
    const h = race.horses;
    const order = [
      finished(h.Antar!, { time: 134.6 }),
      finished(h.Saqr!, { margin: 'NECK', time: 134.7 }),
      finished(h.Shams!, { margin: 'DEAD_HEAT', time: 134.7 }),
      finished(h.Mabrouk!, { margin: 'LENGTHS', lengths: 1.5 }),
      { entryId: h.Fajr, outcome: 'PULLED_UP' },
      { entryId: h.Dhahab, outcome: 'NON_RUNNER' },
    ];
    // Entered once the race is under way.
    await race.result(order).expect(409);
    await race.start();
    await race.result(order).expect(200);
    const s = await race.byHorse();
    expect(s.Antar!.result).toMatchObject({ position: 1, margin: null, time: 134.6, behind: 0 });
    expect(s.Saqr!.result).toMatchObject({ position: 2, margin: 'NECK', behind: 0.3 });
    expect(s.Shams!.result).toMatchObject({ position: 2, margin: 'DEAD_HEAT', behind: 0.3 });
    expect(s.Mabrouk!.result).toMatchObject({ position: 4, lengths: 1.5, time: null, behind: 1.8 });
    expect(s.Fajr!.result).toMatchObject({ position: null, outcome: 'PULLED_UP' });
    expect(s.Dhahab!.result).toMatchObject({ position: null, outcome: 'NON_RUNNER' });
    // With a result, the runners are listed in the finishing order.
    expect(((await race.view()).runners as Runner[]).map((r) => r.entry.horse.name.en)).toEqual([
      'Antar',
      'Saqr',
      'Shams',
      'Mabrouk',
      'Fajr',
      'Dhahab',
    ]);

    // The winner's time is needed; every horse after it is some distance behind; every runner once.
    const [first, ...rest] = order;
    await race.result([{ ...first, time: undefined }, ...rest]).expect(400);
    await race.result([{ ...first, margin: 'HEAD' }, ...rest]).expect(400);
    await race.result([first, { ...rest[0], margin: undefined }, ...rest.slice(1)]).expect(400);
    await race.result([first, ...rest.slice(0, 3), { ...rest[1], margin: 'NOSE' }]).expect(400);
    await race.result(order.slice(0, 5)).expect(400);
    // A margin in lengths is in quarters.
    await race
      .result([first, ...rest.map((r, i) => (i === 2 ? { ...r, lengths: 1.3 } : r))])
      .expect(400);
  });

  it('a correction replaces the result and is logged; closing makes it final, in the horses’ form and histories', async () => {
    const { as, event, races } = await meeting(['14:00', '16:00']);
    const [first, second] = races;
    const h = first!.horses;
    await first!.start();
    await first!
      .result([
        finished(h.Saqr!, { time: 134.6 }),
        finished(h.Antar!, { margin: 'SHORT_HEAD' }),
        ...['Shams', 'Mabrouk', 'Fajr'].map((n, i) =>
          finished(h[n]!, { margin: 'LENGTHS', lengths: i + 1 }),
        ),
        { entryId: h.Dhahab, outcome: 'FELL' },
      ])
      .expect(200);
    // The stewards' photo: Antar first by a short head.
    await first!
      .result([
        finished(h.Antar!, { time: 134.6 }),
        finished(h.Saqr!, { margin: 'SHORT_HEAD' }),
        ...['Shams', 'Mabrouk', 'Fajr'].map((n, i) =>
          finished(h[n]!, { margin: 'LENGTHS', lengths: i + 1 }),
        ),
        { entryId: h.Dhahab, outcome: 'FELL' },
      ])
      .expect(200);
    expect((await first!.byHorse()).Antar!.result!.position).toBe(1);

    const {
      body: { items: changes },
    } = await api().get(`/organiser/events/${event.id}/changes`).set('Cookie', as).expect(200);
    const results = changes.filter((c: { subject: string }) => c.subject === 'RACE_RESULT');
    expect(results.map((c: { action: string }) => c.action)).toEqual(['UPDATED', 'CREATED']);
    expect(results[0].before.winner).toBe('Saqr');
    expect(results[0].after.winner).toBe('Antar');

    // Until the race is closed, the result isn't final: no form, no history, no winner.
    const horse = await db.entry.findUniqueOrThrow({ where: { id: h.Antar! } });
    const run = async () =>
      (await api().get(`/horses/${horse.horseId}`).expect(200)).body.history.find(
        (x: { competition: { id: string } }) => x.competition.id === first!.id,
      );
    const winner = async () => (await api().get(`/events/${event.slug}`).expect(200)).body.winner;
    expect((await second!.byHorse()).Antar!.form).toEqual([]);
    expect((await run()).race).toBeNull();
    expect(await winner()).toBeNull();
    await first!.close();
    await first!.result([]).expect(409);
    // Its card is frozen too.
    await api()
      .put(`${first!.base}/race-card`)
      .set('Cookie', as)
      .send({ distanceM: 2000, going: null, runners: [] })
      .expect(409);
    expect(await winner()).toMatchObject({ horse: { en: 'Antar' } });
    const next = await second!.byHorse();
    expect(next.Antar!.form).toEqual(['1']);
    expect(next.Saqr!.form).toEqual(['2']);
    expect(next.Dhahab!.form).toEqual(['F']);

    expect((await run()).race).toMatchObject({ position: 1, outcome: 'FINISHED', time: 134.6 });

    // Reopened by an admin, the result can be corrected again, and it isn't final meanwhile.
    const admin = await account(app, db, 'Amel Admin', 'fan,admin');
    await api()
      .post(`/admin/competitions/${first!.id}/reopen`)
      .set('Cookie', admin.cookie)
      .expect(200);
    expect((await second!.byHorse()).Antar!.form).toEqual([]);
    await api().delete(`${first!.base}/race-result`).set('Cookie', as).expect(204);
    expect((await first!.byHorse()).Antar!.result).toBeNull();
  });

  it('form is the last four races run, most recent first, leaving out races not run', async () => {
    const { races } = await meeting([
      '10:00',
      '11:00',
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
    ]);
    // Antar's places in the first six races; in the third he doesn't run.
    const places: (number | 'NON_RUNNER')[] = [3, 2, 'NON_RUNNER', 4, 1, 5];
    for (const [i, place] of places.entries()) {
      const race = races[i]!;
      const h = race.horses;
      const others = HORSES.filter((n) => n !== 'Antar');
      const order = place === 'NON_RUNNER' ? others : others.toSpliced(place - 1, 0, 'Antar');
      await race.start();
      await race
        .result([
          ...order.map((n, j) =>
            finished(h[n]!, j === 0 ? { time: 120 } : { margin: 'LENGTHS', lengths: 1 }),
          ),
          ...(place === 'NON_RUNNER' ? [{ entryId: h.Antar, outcome: 'NON_RUNNER' }] : []),
        ])
        .expect(200);
      await race.close();
    }
    expect((await races[6]!.byHorse()).Antar!.form).toEqual(['5', '1', '4', '2']);
  });
});
