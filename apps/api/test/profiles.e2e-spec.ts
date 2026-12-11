import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const db = testDb();
let app: INestApplication;
const api = () => request(app.getHttpServer());
const thisYear = new Date(Date.now() + 3_600_000).getUTCFullYear(); // in Tunisia

/**
 * An organiser's event a number of days away, with an endurance ride and a jumping class,
 * whose entries are imported from the given lists.
 */
async function eventWithEntries(
  name: string,
  inDays: number,
  ride: string[],
  jumping: string[] = [],
) {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', organiser.cookie)
    .send({
      name: { en: name, fr: name, ar: name },
      venue: { en: 'Tozeur', fr: 'Tozeur', ar: 'توزر' },
      governorate: 'tozeur',
      startDate: day(inDays),
      endDate: day(inDays),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        {
          discipline: 'ENDURANCE',
          class: 'CEI 1*',
          distanceKm: 100,
          startsAt: `${day(inDays)}T07:00`,
        },
        {
          discipline: 'SHOW_JUMPING',
          class: '1.20 m',
          distanceKm: null,
          startsAt: `${day(inDays)}T15:00`,
        },
      ],
    })
    .expect(201);
  for (const [competition, rows] of [
    [event.competitions[0], ride],
    [event.competitions[1], jumping],
  ] as const) {
    if (!rows.length) continue;
    await api()
      .post(`/organiser/events/${event.id}/competitions/${competition.id}/entries/import`)
      .set('Cookie', organiser.cookie)
      .send({ csv: ['bib,rider,rider_ar,horse,horse_ar,club,horse_passport', ...rows].join('\n') })
      .expect(201);
  }
  return event;
}

/** Facts not yet entered through the app (they come from the seed for now). */
async function describeHorse(name: string, facts: object) {
  const horse = await db.horse.findFirstOrThrow({
    where: { name: { path: ['en'], equals: name } },
  });
  await db.horse.update({ where: { id: horse.id }, data: facts });
  return horse.id;
}

beforeAll(async () => {
  app = await createTestApp();
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const names = (list: { name: { en: string } }[]) => list.map((h) => h.name.en).sort();

describe('the horses list', () => {
  beforeEach(async () => {
    await eventWithEntries(
      'Tozeur Ride',
      -30,
      [
        '14,Yassine Ben Ammar,ياسين بن عمار,Rih El Janoub,ريح الجنوب,Écurie Ben Ammar',
        '7,Mariem Trabelsi,,Zahrat El Jerid,زهرة الجريد,Haras du Jérid',
      ],
      ['1,Karim Haddad,,Zitouna,زيتونة,Club hippique de La Soukra'],
    );
    await describeHorse('Rih El Janoub', {
      bornYear: thisYear - 11,
      governorate: 'tozeur',
      breed: 'PUREBRED_ARABIAN',
    });
    await describeHorse('Zahrat El Jerid', { bornYear: thisYear - 6, governorate: 'tozeur' });
    await describeHorse('Zitouna', { bornYear: thisYear - 12, governorate: 'ariana' });
  });

  it('lists every horse with its rider, club, discipline and age', async () => {
    const {
      body: { items: body },
    } = await api().get('/horses').expect(200);
    expect(names(body)).toEqual(['Rih El Janoub', 'Zahrat El Jerid', 'Zitouna']);
    expect(body.find((h: { name: { en: string } }) => h.name.en === 'Rih El Janoub')).toMatchObject(
      {
        discipline: 'ENDURANCE',
        breed: 'PUREBRED_ARABIAN',
        age: 11,
        governorate: 'tozeur',
        rider: { name: { en: 'Yassine Ben Ammar' } },
        club: { en: 'Écurie Ben Ammar' },
        entries: 1,
      },
    );
  });

  it('searches names in Latin letters, without regard to case or accents, and in Arabic', async () => {
    expect(names((await api().get('/horses').query({ q: 'ZAHRAT' })).body.items)).toEqual([
      'Zahrat El Jerid',
    ]);
    expect(names((await api().get('/horses').query({ q: 'jérid' })).body.items)).toEqual([
      'Zahrat El Jerid',
    ]);
    expect(names((await api().get('/horses').query({ q: 'ريح' })).body.items)).toEqual([
      'Rih El Janoub',
    ]);
  });

  it('filters by discipline, age and governorate, together', async () => {
    const list = async (query: object) =>
      names((await api().get('/horses').query(query).expect(200)).body.items);
    expect(await list({ discipline: 'SHOW_JUMPING' })).toEqual(['Zitouna']);
    expect(await list({ age: '4-7' })).toEqual(['Zahrat El Jerid']);
    expect(await list({ age: '8-11' })).toEqual(['Rih El Janoub']);
    expect(await list({ age: '12-plus' })).toEqual(['Zitouna']);
    expect(await list({ governorate: 'tozeur' })).toEqual(['Rih El Janoub', 'Zahrat El Jerid']);
    expect(await list({ governorate: 'tozeur', discipline: 'ENDURANCE', age: '4-7' })).toEqual([
      'Zahrat El Jerid',
    ]);
    expect(await list({ q: 'zitouna', discipline: 'ENDURANCE' })).toEqual([]);
    await api().get('/horses').query({ age: 'old' }).expect(400);
  });
});

describe('a horse’s profile', () => {
  it('shows its facts, its latest rider and club, and every competition, most recent first', async () => {
    const past = await eventWithEntries('Douz Autumn Ride', -40, [
      // The passport makes them the same horse, though the club changed.
      '22,Hichem Jaziri,,Rih El Janoub,ريح الجنوب,Écurie de Douz,TUN-E 10472',
    ]);
    const next = await eventWithEntries('Tozeur Winter Ride', 20, [
      '14,Yassine Ben Ammar,,Rih El Janoub,ريح الجنوب,Écurie Ben Ammar,TUN-E 10472',
    ]);
    const id = await describeHorse('Rih El Janoub', {
      breed: 'PUREBRED_ARABIAN',
      sex: 'GELDING',
      colour: 'GREY',
      bornYear: thisYear - 11,
      owner: { en: 'Écurie Ben Ammar', fr: 'Écurie Ben Ammar', ar: 'إسطبل بن عمار' },
      governorate: 'tozeur',
    });

    const { body } = await api().get(`/horses/${id}`).expect(200);
    expect(body).toMatchObject({
      name: { en: 'Rih El Janoub', ar: 'ريح الجنوب' },
      discipline: 'ENDURANCE',
      breed: 'PUREBRED_ARABIAN',
      sex: 'GELDING',
      colour: 'GREY',
      bornYear: thisYear - 11,
      age: 11,
      owner: { ar: 'إسطبل بن عمار' },
      governorate: 'tozeur',
      passport: 'TUN-E 10472',
      rider: { name: { en: 'Yassine Ben Ammar' } }, // the latest entry's
      club: { en: 'Écurie Ben Ammar' },
      entries: 2,
    });
    const {
      body: { items: list },
    } = await api().get('/horses').query({ q: 'rih' });
    expect(list[0].rider.name.en).toBe('Yassine Ben Ammar');
    expect(body.history).toMatchObject([
      {
        event: { slug: next.slug, name: { en: 'Tozeur Winter Ride' } },
        competition: {
          discipline: 'ENDURANCE',
          class: 'CEI 1*',
          distanceKm: 100,
          startsAt: expect.stringMatching(day(20)),
        },
        rider: { name: { en: 'Yassine Ben Ammar' } },
        bib: 14,
        status: 'ENTERED',
      },
      {
        event: { slug: past.slug, name: { en: 'Douz Autumn Ride' } },
        rider: { name: { en: 'Hichem Jaziri' } },
        bib: 22,
      },
    ]);
  });

  it('is not found for an unknown horse', async () => {
    await api().get('/horses/00000000-0000-4000-8000-000000000000').expect(404);
    await api().get('/horses/not-an-id').expect(400);
  });
});

describe('riders', () => {
  beforeEach(async () => {
    await eventWithEntries(
      'Tozeur Ride',
      -30,
      [
        '14,Yassine Ben Ammar,ياسين بن عمار,Rih El Janoub,,Écurie Ben Ammar',
        '22,Hichem Jaziri,هشام الجزيري,Barq,,Écurie de Douz',
        '25,Nour Chaabane,نور شعبان,Nasim Douz,,Écurie de Douz',
      ],
      ['1,Karim Haddad,كريم الحداد,Zitouna,,Club hippique de La Soukra'],
    );
  });

  it('lists the clubs, by name', async () => {
    const { body } = await api().get('/clubs').expect(200);
    expect(body.map((c: { name: { en: string } }) => c.name.en)).toEqual([
      'Club hippique de La Soukra',
      'Écurie Ben Ammar',
      'Écurie de Douz',
    ]);
  });

  it('lists riders with their club, disciplines and number of entries; by name and by club', async () => {
    const {
      body: { items: all },
    } = await api().get('/riders').expect(200);
    expect(names(all)).toEqual([
      'Hichem Jaziri',
      'Karim Haddad',
      'Nour Chaabane',
      'Yassine Ben Ammar',
    ]);
    expect(all.find((r: { name: { en: string } }) => r.name.en === 'Karim Haddad')).toMatchObject({
      club: { name: { en: 'Club hippique de La Soukra' } },
      disciplines: ['SHOW_JUMPING'],
      entries: 1,
    });

    const douz = all.find((r: { name: { en: string } }) => r.name.en === 'Hichem Jaziri').club.id;
    expect(
      names((await api().get('/riders').query({ club: douz }).expect(200)).body.items),
    ).toEqual(['Hichem Jaziri', 'Nour Chaabane']);
    expect(names((await api().get('/riders').query({ q: 'ben ammar' })).body.items)).toEqual([
      'Yassine Ben Ammar',
    ]);
    expect(names((await api().get('/riders').query({ q: 'شعبان' })).body.items)).toEqual([
      'Nour Chaabane',
    ]);
    expect(names((await api().get('/riders').query({ q: 'nour', club: douz })).body.items)).toEqual(
      ['Nour Chaabane'],
    );
  });

  it('shows a rider’s club, horses and competitions, most recent first', async () => {
    await eventWithEntries('Douz Winter Ride', 15, ['3,Yassine Ben Ammar,,Sahm,,Écurie Ben Ammar']);
    const {
      body: { items: list },
    } = await api().get('/riders').query({ q: 'yassine' });
    await db.rider.update({
      where: { id: list[0].id },
      data: { licence: 'FTSE-04417', governorate: 'tozeur', bornYear: 1991 },
    });

    const { body } = await api().get(`/riders/${list[0].id}`).expect(200);
    expect(body).toMatchObject({
      name: { en: 'Yassine Ben Ammar', ar: 'ياسين بن عمار' },
      club: { name: { ar: 'Écurie Ben Ammar' } },
      licence: 'FTSE-04417',
      governorate: 'tozeur',
      bornYear: 1991,
      disciplines: ['ENDURANCE'],
      entries: 2,
    });
    expect(body.horses.map((h: { name: { en: string } }) => h.name.en)).toEqual([
      'Sahm',
      'Rih El Janoub',
    ]);
    expect(
      body.history.map(
        (h: { event: { name: { en: string } }; horse: { name: { en: string } } }) => [
          h.event.name.en,
          h.horse.name.en,
        ],
      ),
    ).toEqual([
      ['Douz Winter Ride', 'Sahm'],
      ['Tozeur Ride', 'Rih El Janoub'],
    ]);
    await api().get('/riders/00000000-0000-4000-8000-000000000000').expect(404);
  });
});
