import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { account, day } from './support/accounts.js';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const db = testDb();
let app: INestApplication;
const api = () => request(app.getHttpServer());

/** An organiser's event with a 120 km ride; `path` builds its competition's entry routes. */
async function rideWithOrganiser() {
  const organiser = await account(app, db, 'Olfa Organiser', 'fan,organiser');
  const { body: event } = await api()
    .post('/organiser/events')
    .set('Cookie', organiser.cookie)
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
  const path = (rest = '') =>
    `/organiser/events/${event.id}/competitions/${ride.id}/entries${rest}`;
  const as = organiser.cookie;
  return { event, ride, path, as };
}

const csv = (...lines: string[]) => lines.join('\n') + '\n';
const header =
  'bib,rider,rider_ar,rider_fei_id,rider_licence,horse,horse_ar,horse_fei_id,horse_passport,club,club_ar';

beforeAll(async () => {
  app = await createTestApp();
});
// Profiles are shared by every competition, so each test starts from an empty database.
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('importing an entry list', () => {
  it('checks a clean file without saving anything, then imports every row', async () => {
    const { path, as } = await rideWithOrganiser();
    const file = csv(
      header,
      '14,Yassine Ben Ammar,ياسين بن عمار,10087421,FTSE-04417,Rih El Janoub,ريح الجنوب,,TUN-E 10472,Écurie Ben Ammar,إسطبل بن عمار',
      '7,Mariem Trabelsi,,,,Zahrat El Jerid,,,,Haras du Jérid,',
      ',Hichem Jaziri,,,,Barq,,,,,',
    );

    const { body: report } = await api()
      .post(path('/import/check'))
      .set('Cookie', as)
      .send({ csv: file })
      .expect(200);
    expect(report).toMatchObject({
      fileProblems: [],
      canImport: true,
      rows: [
        {
          line: 2,
          bib: 14,
          rider: { name: 'Yassine Ben Ammar', known: false },
          horse: { name: 'Rih El Janoub', known: false },
          club: 'Écurie Ben Ammar',
          problems: [],
        },
        {
          line: 3,
          bib: 7,
          rider: { name: 'Mariem Trabelsi' },
          horse: { name: 'Zahrat El Jerid' },
          club: 'Haras du Jérid',
          problems: [],
        },
        {
          line: 4,
          bib: null,
          rider: { name: 'Hichem Jaziri' },
          horse: { name: 'Barq' },
          club: null,
          problems: [],
        },
      ],
    });
    const { body: before } = await api().get(path()).set('Cookie', as).expect(200);
    expect(before).toEqual([]);

    await api().post(path('/import')).set('Cookie', as).send({ csv: file }).expect(201);
    const { body: entries } = await api().get(path()).set('Cookie', as).expect(200);
    expect(entries).toMatchObject([
      {
        bib: 7,
        rider: { name: { en: 'Mariem Trabelsi', ar: 'Mariem Trabelsi' } },
        horse: { name: { en: 'Zahrat El Jerid' } },
        club: { en: 'Haras du Jérid' },
        status: 'ENTERED',
      },
      {
        bib: 14,
        rider: { name: { en: 'Yassine Ben Ammar', ar: 'ياسين بن عمار' } },
        horse: { name: { ar: 'ريح الجنوب' } },
        club: { ar: 'إسطبل بن عمار' },
        status: 'ENTERED',
      },
      {
        bib: null,
        rider: { name: { en: 'Hichem Jaziri' } },
        horse: { name: { en: 'Barq' } },
        club: null,
        status: 'ENTERED',
      },
    ]);
  });

  it('lists every rejected row with its reason, and refuses to import any of them', async () => {
    const { path, as } = await rideWithOrganiser();
    const file = csv(
      'Bib;Rider;Horse;Club', // as Excel saves in French: semicolons, and headers in any case
      '3;Salma Gharbi;Layla Tozeur;Club équestre de Tozeur',
      'twelve;Anis Belhaj;Sultan El Kef;Écurie El Kef',
      '3;Rania Mejri;Ghazal;Écurie Mejri',
      '18;Oussama Dridi;;Écurie de Nefta',
      '20;salma  GHARBI;Faris Nefta;Club equestre de Tozeur',
    );
    const { body: report } = await api()
      .post(path('/import/check'))
      .set('Cookie', as)
      .send({ csv: file })
      .expect(200);
    expect(report.canImport).toBe(false);
    expect(
      report.rows.map((r: { line: number; problems: object[] }) => [r.line, r.problems]),
    ).toEqual([
      [2, []],
      [3, [{ code: 'badBib' }]],
      [4, [{ code: 'bibTwice', line: 2 }]],
      [5, [{ code: 'horseMissing' }]],
      // The same rider: case, spacing and accents don't make a new person.
      [6, [{ code: 'riderTwice', line: 2 }]],
    ]);

    await api().post(path('/import')).set('Cookie', as).send({ csv: file }).expect(400);
    const { body: entries } = await api().get(path()).set('Cookie', as).expect(200);
    expect(entries).toEqual([]);
  });

  it('explains a file it cannot use', async () => {
    const { path, as } = await rideWithOrganiser();
    const check = async (file: string) =>
      (await api().post(path('/import/check')).set('Cookie', as).send({ csv: file }).expect(200))
        .body;
    expect(await check(csv('bib,rider,club', '1,Salma Gharbi,Tozeur'))).toMatchObject({
      canImport: false,
      fileProblems: [{ code: 'missingColumns', columns: ['horse'] }],
    });
    expect(await check(csv(header))).toMatchObject({ fileProblems: [{ code: 'empty' }] });
    expect(await check(csv('rider,horse', '"Salma Gharbi,Layla'))).toMatchObject({
      fileProblems: [{ code: 'unreadable' }],
    });
    // A file saved in another encoding than UTF-8 arrives with replacement characters.
    expect(await check(csv('rider,horse', 'Salma Gharbi,\uFFFDcurie'))).toMatchObject({
      fileProblems: [{ code: 'notUtf8' }],
    });
    const many = Array.from({ length: 501 }, (_, i) => `${i + 1},Rider ${i},Horse ${i}`);
    expect(await check(csv('bib,rider,horse', ...many))).toMatchObject({
      fileProblems: [{ code: 'tooManyRows', max: 500 }],
    });
  });

  it('takes a full list of 500 rows with every column filled', async () => {
    const { path, as } = await rideWithOrganiser();
    const rows = Array.from(
      { length: 500 },
      (_, i) =>
        `${i + 1},Mohamed Amine Ben Abdallah ${i},محمد أمين بن عبد الله ${i},${10_000_000 + i},FTSE-${10_000 + i},` +
        `Rih El Janoub El Kebir ${i},ريح الجنوب الكبير ${i},104XY${i},TUN-E ${20_000 + i},` +
        `Club hippique de Tozeur ${i % 20},نادي الفروسية بتوزر ${i % 20}`,
    );
    const file = csv(header, ...rows);
    expect(Buffer.byteLength(file)).toBeGreaterThan(100_000); // over the usual request limit
    const { body } = await api()
      .post(path('/import/check'))
      .set('Cookie', as)
      .send({ csv: file })
      .expect(200);
    expect(body.canImport).toBe(true);
  });

  it('matches riders and horses to existing profiles instead of duplicating them', async () => {
    const first = await rideWithOrganiser();
    await api()
      .post(first.path('/import'))
      .set('Cookie', first.as)
      .send({
        csv: csv(
          header,
          '1,Yassine Ben Ammar,,,FTSE-04417,Rih El Janoub,,,TUN-E 10472,Écurie Ben Ammar,',
          '2,Hichem Jaziri,,,,Barq,,,,Écurie de Douz,',
          '3,Nour Chaabane,,,,Nasim Douz,,,,Écurie de Douz,',
        ),
      })
      .expect(201);

    const second = await rideWithOrganiser();
    const file = csv(
      header,
      // The licence decides, whatever the spelling or club; the horse is known by its passport.
      '1,Yasine Benammar,,10087421,FTSE-04417,Rih el Janoub,,,TUN-E 10472,Haras du Jérid,',
      // No numbers: the same name in the same club is the same rider and horse.
      '2,HICHEM JAZIRI,,,,barq,,,,Ecurie de Douz,',
      // The same name in another club is someone else.
      '3,Nour Chaabane,,,,Nasim Douz,,,,Écurie de Kebili,',
    );
    const { body: report } = await api()
      .post(second.path('/import/check'))
      .set('Cookie', second.as)
      .send({ csv: file })
      .expect(200);
    expect(
      report.rows.map((r: { rider: { known: boolean }; horse: { known: boolean } }) => [
        r.rider.known,
        r.horse.known,
      ]),
    ).toEqual([
      [true, true],
      [true, true],
      [false, false],
    ]);
    await api()
      .post(second.path('/import'))
      .set('Cookie', second.as)
      .send({ csv: file })
      .expect(201);

    const ids = async ({ path, as }: typeof first) =>
      (await api().get(path()).set('Cookie', as).expect(200)).body.map(
        (e: { rider: { id: string }; horse: { id: string } }) => [e.rider.id, e.horse.id],
      );
    const [before, after] = [await ids(first), await ids(second)];
    expect(after[0]).toEqual(before[0]);
    expect(after[1]).toEqual(before[1]);
    expect(after[2][0]).not.toBe(before[2][0]);
    expect(after[2][1]).not.toBe(before[2][1]);

    // Yassine gained an FEI ID from the second list, so it now finds him on its own.
    const third = await rideWithOrganiser();
    const { body: byFei } = await api()
      .post(third.path('/import/check'))
      .set('Cookie', third.as)
      .send({ csv: csv(header, '1,Y. Ben Ammar,,10087421,,Sahm,,,,,') })
      .expect(200);
    expect(byFei.rows[0].rider.known).toBe(true);
  });

  it('rejects a row whose numbers belong to different riders', async () => {
    const first = await rideWithOrganiser();
    await api()
      .post(first.path('/import'))
      .set('Cookie', first.as)
      .send({
        csv: csv(
          header,
          '1,Yassine Ben Ammar,,10087421,FTSE-04417,Rih El Janoub,,,TUN-E 10472,,',
          '2,Mariem Trabelsi,,,FTSE-05120,Zahrat El Jerid,,,,,',
        ),
      })
      .expect(201);
    const second = await rideWithOrganiser();
    const { body: report } = await api()
      .post(second.path('/import/check'))
      .set('Cookie', second.as)
      .send({
        csv: csv(
          header,
          // Yassine's FEI ID with Mariem's licence.
          '1,Yassine Ben Ammar,,10087421,FTSE-05120,Barq,,,,,',
          // Rih El Janoub's passport, with another FEI ID than the one on file is fine: it had none.
          '2,Hichem Jaziri,,,,Rih El Janoub,,104AB12,TUN-E 10472,,',
          // Yassine's licence, with an FEI ID that isn't his.
          '3,Yassine Ben Ammar,,10099999,FTSE-04417,Sahm,,,,,',
        ),
      })
      .expect(200);
    expect(report.rows[0].problems).toEqual([{ code: 'riderIdsConflict' }]);
    expect(report.rows[1].problems).toEqual([]);
    expect(report.rows[1].horse.known).toBe(true);
    expect(report.rows[2].problems).toEqual([{ code: 'riderIdsConflict' }]);
  });
});

describe('single entries and bibs', () => {
  const yassine = {
    bib: 14,
    rider: { name: 'Yassine Ben Ammar', nameAr: 'ياسين بن عمار', licence: 'FTSE-04417' },
    horse: { name: 'Rih El Janoub', passport: 'TUN-E 10472' },
    club: { name: 'Écurie Ben Ammar' },
  };

  it('adds an entry, then changes its bib, and withdraws and reinstates it', async () => {
    const { path, as } = await rideWithOrganiser();
    const { body: added } = await api().post(path()).set('Cookie', as).send(yassine).expect(201);
    expect(added).toMatchObject({
      bib: 14,
      status: 'ENTERED',
      rider: { name: { en: 'Yassine Ben Ammar', ar: 'ياسين بن عمار' } },
      club: { en: 'Écurie Ben Ammar' },
    });

    const change = (body: object) =>
      api()
        .patch(path(`/${added.id}`))
        .set('Cookie', as)
        .send(body);
    expect((await change({ bib: 4 }).expect(200)).body).toMatchObject({ bib: 4 });
    expect((await change({ status: 'WITHDRAWN' }).expect(200)).body).toMatchObject({
      bib: 4,
      status: 'WITHDRAWN',
    });
    expect((await change({ status: 'ENTERED' }).expect(200)).body.status).toBe('ENTERED');
    expect((await change({ bib: null }).expect(200)).body.bib).toBeNull();
  });

  it('keeps bibs, riders and horses unique within a competition', async () => {
    const { path, as } = await rideWithOrganiser();
    await api().post(path()).set('Cookie', as).send(yassine).expect(201);
    const { body: mariem } = await api()
      .post(path())
      .set('Cookie', as)
      .send({
        bib: 7,
        rider: { name: 'Mariem Trabelsi' },
        horse: { name: 'Zahrat El Jerid' },
        club: null,
      })
      .expect(201);

    // Typed in: the bib is taken, and Yassine (by his licence) is already entered.
    const { body: refused } = await api()
      .post(path())
      .set('Cookie', as)
      .send({ ...yassine, horse: { name: 'Sahm' } })
      .expect(400);
    expect(refused.problems).toEqual([{ code: 'bibTaken' }, { code: 'riderEntered' }]);

    // Changed: another entry's bib.
    await api()
      .patch(path(`/${mariem.id}`))
      .set('Cookie', as)
      .send({ bib: 14 })
      .expect(409);

    // Imported: the same checks against what is saved.
    const { body: report } = await api()
      .post(path('/import/check'))
      .set('Cookie', as)
      .send({
        csv: csv(
          header,
          '7,Salma Gharbi,,,,Layla Tozeur,,,,,',
          '8,Hichem Jaziri,,,,Rih El Janoub,,,TUN-E 10472,,',
        ),
      })
      .expect(200);
    expect(report.rows.map((r: { problems: object[] }) => r.problems)).toEqual([
      [{ code: 'bibTaken' }],
      [{ code: 'horseEntered' }],
    ]);
  });

  it('is only for the organiser of the event', async () => {
    const { path } = await rideWithOrganiser();
    const other = await account(app, db, 'Other Organiser', 'fan,organiser');
    const fan = await account(app, db, 'Fatma Fan');
    await api().get(path()).set('Cookie', other.cookie).expect(404);
    await api().post(path()).set('Cookie', other.cookie).send(yassine).expect(404);
    await api().get(path()).set('Cookie', fan.cookie).expect(403);
    await api().get(path()).expect(401);
  });
});

describe('the public event', () => {
  it('lists each competition’s entries, withdrawn ones included', async () => {
    const { event, path, as } = await rideWithOrganiser();
    await api()
      .post(path('/import'))
      .set('Cookie', as)
      .send({
        csv: csv(
          header,
          '14,Yassine Ben Ammar,,,,Rih El Janoub,,,,Écurie Ben Ammar,',
          '7,Mariem Trabelsi,,,,Zahrat El Jerid,,,,,',
        ),
      })
      .expect(201);
    const { body: entries } = await api().get(path()).set('Cookie', as);
    await api()
      .patch(path(`/${entries[0].id}`))
      .set('Cookie', as)
      .send({ status: 'WITHDRAWN' })
      .expect(200);

    const { body } = await api().get(`/events/${event.slug}`).expect(200);
    expect(body.competitions[0].entries).toMatchObject([
      { bib: 7, rider: { name: { en: 'Mariem Trabelsi' } }, club: null, status: 'WITHDRAWN' },
      {
        bib: 14,
        horse: { name: { en: 'Rih El Janoub' } },
        club: { en: 'Écurie Ben Ammar' },
        status: 'ENTERED',
      },
    ]);
  });
  it('counts the horses entered on the calendar, leaving out withdrawn ones', async () => {
    const { event, path, as } = await rideWithOrganiser();
    await api()
      .post(path('/import'))
      .set('Cookie', as)
      .send({
        csv: csv(
          header,
          '14,Yassine Ben Ammar,,,,Rih El Janoub,,,,,',
          '7,Mariem Trabelsi,,,,Zahrat El Jerid,,,,,',
          '3,Fares Hamdi,,,,Antar,,,,,',
        ),
      })
      .expect(201);
    const { body: entries } = await api().get(path()).set('Cookie', as);
    await api()
      .patch(path(`/${entries[0].id}`))
      .set('Cookie', as)
      .send({ status: 'WITHDRAWN' })
      .expect(200);

    const { body: list } = await api()
      .get('/events')
      .query({ from: day(40), to: day(40) })
      .expect(200);
    expect(list).toMatchObject([{ slug: event.slug, entered: 2 }]);
    expect((await api().get(`/events/${event.slug}`).expect(200)).body.entered).toBe(2);
  });
});
