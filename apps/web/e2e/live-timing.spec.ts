import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { db } from './support/db';
import { API_PORT } from './support/env';
import { freshNumber, latestCodeFor } from './support/texts';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const API = `http://localhost:${API_PORT}`;

/**
 * An 80 km ride that started an hour ago, with a vet gate at 40 km and two horses, and an
 * official invited to the vet gate. Made through the API; the start is moved into the past in
 * the database, since organisers only plan future events.
 */
async function rideUnderWay(page: Page) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = `Kebili Ride ${Date.now()}`;
  const res = await page.request.post(`${API}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'رحلة قبلي' },
      venue: { en: 'Kebili', fr: 'Kébili', ar: 'قبلي' },
      governorate: 'kebili',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 1*', distanceKm: 80, startsAt: `${day(30)}T07:00` },
      ],
    },
  });
  expect(res.status()).toBe(201);
  const event = await res.json();
  const competition = event.competitions[0];
  const base = `${API}/organiser/events/${event.id}/competitions/${competition.id}`;
  const course = await (
    await page.request.put(`${base}/course`, {
      data: {
        loops: [
          { distanceKm: 40, restMinutes: 40 },
          { distanceKm: 40, restMinutes: 0 },
        ],
        checkpoints: [],
        rules: { heartRateLimit: 64, presentationMinutes: 15 },
      },
    })
  ).json();
  for (const [bib, rider, horse] of [
    [21, 'Sami Douzi', 'Chergui'],
    [22, 'Rania Mejri', 'Ghibli'],
  ] as const) {
    const entry = await page.request.post(`${base}/entries`, {
      data: { bib, rider: { name: rider }, horse: { name: horse }, club: null },
    });
    expect(entry.status()).toBe(201);
  }
  // One official at the vet gate, one at the finish.
  const [number, finishNumber] = [freshNumber(), freshNumber()];
  for (const [phone, gate] of [
    [number, course.gates[0]],
    [finishNumber, course.gates[1]],
  ] as const) {
    const invite = await page.request.post(`${base}/officials`, {
      data: { phoneNumber: phone.e164, gateId: gate.id },
    });
    expect(invite.status()).toBe(201);
  }
  await db.query(
    'UPDATE "Competition" SET "startsAt" = now() - interval \'1 hour\' WHERE id = $1',
    [competition.id],
  );
  return { event, number, finishNumber };
}

/** The official signs in with their number and accepts the invitation. */
async function officialAtGate(
  page: Page,
  number: ReturnType<typeof freshNumber>,
  gate = 'Vet gate · 40 km',
) {
  await page.goto('/en/officials');
  await main(page).getByLabel('Mobile number').filter({ visible: true }).fill(number.spaced);
  await main(page).getByRole('button', { name: 'Send code' }).click();
  await expect(main(page)).toContainText('We texted a 6-digit code');
  await main(page)
    .getByLabel('Six-digit code')
    .filter({ visible: true })
    .pressSequentially(await latestCodeFor(number.e164));
  await main(page).getByRole('button', { name: 'Accept' }).click();
  await main(page).getByRole('link', { name: 'Open the gate' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(gate);
}

test('an official records horses at the vet gate, and the live timing shows them', async ({
  page,
  browser,
}) => {
  const { event, number, finishNumber } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const gate = main(official);

  await gate.getByRole('button', { name: 'Arrived: bib 22' }).click();
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 22').fill('70');
  await gate.getByRole('button', { name: 'Presented: bib 22' }).click();
  await gate.getByLabel('Reason: bib 22').selectOption({ label: 'Metabolic' });
  await gate.getByRole('button', { name: 'Out: bib 22' }).click();
  const row21 = gate.getByRole('row', { name: /Chergui/ });
  await expect(row21).toContainText('56');
  await expect(row21).toContainText('Pass');
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toBeVisible();
  await expect(gate.getByRole('row', { name: /Ghibli/ })).toContainText('Out · Metabolic');
  await expect(await axe(official)).toEqual([]);

  await page.goto(`/en/events/${event.slug}`);
  await main(page).getByRole('link', { name: 'Live timing' }).click();
  const table = main(page).getByRole('table', { name: /Live timing/ });
  const rows = table.getByRole('row');
  await expect(rows.nth(1)).toContainText('1');
  await expect(rows.nth(1)).toContainText('Chergui');
  await expect(rows.nth(1)).toContainText('Sami Douzi');
  await expect(rows.nth(1)).toContainText('On hold at VG1, out at');
  await expect(rows.nth(1)).toContainText('56');
  await expect(rows.nth(1)).toContainText('40.0');
  await expect(rows.nth(2)).toContainText('Ghibli');
  await expect(rows.nth(2)).toContainText('Out at VG1: metabolic');
  await expect(main(page)).toContainText('Updated at');
  await expect(await axe(page)).toEqual([]);

  // Leaving the vet gate puts the horse back on the course.
  await gate.getByRole('button', { name: 'Departed: bib 21' }).click();
  await expect(gate.getByRole('row', { name: /Chergui/ })).not.toContainText('Departed:');
  await page.reload();
  await expect(rows.nth(1)).toContainText('Leader');
  await expect(rows.nth(1)).not.toContainText('On hold');

  // At the finish, only the horse still in the ride can be recorded.
  const finish = await (await browser.newContext()).newPage();
  await officialAtGate(finish, finishNumber, 'Finish · 80 km');
  await expect(main(finish).getByRole('button', { name: 'Arrived: bib 21' })).toBeVisible();
  await expect(main(finish).getByRole('row', { name: /Ghibli/ })).toContainText(
    'Out at an earlier gate',
  );
  await expect(main(finish).getByRole('button', { name: 'Arrived: bib 22' })).toHaveCount(0);
});

test('the live timing reads right to left in Arabic, with Western digits', async ({ page }) => {
  const { event } = await rideUnderWay(page);
  await page.goto(`/ar/events/${event.slug}?tab=live`);
  const table = main(page).getByRole('table');
  await expect(table).toHaveCSS('direction', 'rtl');
  await expect(main(page)).toContainText('لم تُسجَّل أي أوقات بعد');
  await expect(main(page)).not.toContainText(/[٠-٩]/);
});
