import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { db } from './support/db';
import { API, officialAtGate, rideUnderWay } from './support/ride';
import { sampleHorse } from './support/samples';

const main = (page: Page) => page.getByRole('main');
const stage = (page: Page) => main(page).getByRole('region', { name: 'Live now' });
const comingUp = (page: Page) => main(page).getByRole('region', { name: 'Coming up' });

// What leads the page is shared by every test here, so they take turns.
test.describe.configure({ mode: 'serial' });

test('the home page leads with the live ride: its track, leader and timing', async ({ page }) => {
  await page.goto('/en');
  const live = stage(page);
  await expect(live.getByRole('heading', { level: 1 })).toHaveText('Tozeur Desert Endurance');
  await expect(live).toContainText('CEI 2* · 120 km');
  await expect(live).toContainText('Chott el Djerid course');
  for (const figure of ['Leader', 'Leader’s average', 'Riding · on hold · out', 'Next vet gate']) {
    await expect(live.getByText(figure, { exact: true })).toBeVisible();
  }
  await expect(live.getByRole('group', { name: /120 km course/ })).toBeVisible();
  await expect(live.getByRole('note')).toContainText('LEADER');

  const table = main(page).getByRole('table', { name: 'Live timing, top eight' });
  await expect(table.getByRole('row')).toHaveCount(9); // a header, then the top eight
  await expect(table.getByRole('row').nth(1)).toContainText('1');
  await expect(main(page).getByRole('link', { name: 'Full table' })).toHaveAttribute(
    'href',
    '/en/events/tozeur?tab=live',
  );
  await live.getByRole('link', { name: 'Open live timing' }).click();
  await expect(page).toHaveURL(/\/en\/events\/tozeur\?tab=live$/);
});

test('the stage follows the ride as records arrive, and names the other rides under way', async ({
  page,
  browser,
}) => {
  const { event, competition, number } = await rideUnderWay(page, { restMinutes: 0 });
  // Started before the sample ride, so it is the one the page leads with.
  await db.query(`UPDATE "Event" SET "startsAt" = now() - interval '2 days' WHERE id = $1`, [
    event.id,
  ]);
  await db.query(`UPDATE "Competition" SET "startsAt" = now() - interval '2 days' WHERE id = $1`, [
    competition.id,
  ]);
  // A shorter ride of the same event, also under way: the stage keeps the longer one.
  await db.query(
    `INSERT INTO "Competition" (id, "eventId", position, discipline, class, "distanceKm", "startsAt",
       "heartRateLimit", "presentationMinutes", "finalPresentationMinutes", "startedAt", status)
     SELECT gen_random_uuid(), "eventId", position + 1, discipline, 'CEN', 40, "startsAt",
       "heartRateLimit", "presentationMinutes", "finalPresentationMinutes", "startedAt", status
     FROM "Competition" WHERE id = $1`,
    [competition.id],
  );
  try {
    await page.goto('/en');
    const live = stage(page);
    await expect(live.getByRole('heading', { level: 1 })).toHaveText(event.name.en);
    await expect(live).toContainText('CEI 1* · 80 km');
    const nextGate = live.getByRole('definition').filter({ hasText: /km$/ });
    await expect(nextGate).toHaveText('VG1 · 40 km');
    await expect(main(page).getByRole('navigation', { name: 'Also live' })).toContainText(
      'Tozeur Desert Endurance',
    );
    await expect(main(page).getByRole('navigation', { name: 'Also live' })).toContainText('CEN');
    const table = main(page).getByRole('table', { name: 'Live timing, top eight' });
    await expect(table.getByRole('row')).toHaveCount(3);

    const official = await (await browser.newContext()).newPage();
    await officialAtGate(official, number);
    const gate = main(official);
    await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
    await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
    await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
    await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
    await expect(gate.getByRole('status')).toContainText('All records sent');

    // Without reloading, the leader appears on the track, in the figures and the table.
    await expect(live.getByRole('note')).toContainText('#21 CHERGUI');
    await expect(table.getByRole('row').nth(1)).toContainText('Chergui');
    await expect(table.getByRole('row').nth(1)).toContainText('56');
    await expect(live).toContainText('#21 Chergui');
    // The leader is past the vet gate: the finish is next.
    await expect(nextGate).toHaveText('Finish · 80 km');
  } finally {
    // Back where other tests expect it: a month away.
    await db.query(`UPDATE "Event" SET "startsAt" = now() + interval '30 days' WHERE id = $1`, [
      event.id,
    ]);
  }
});

test('coming up lists the next events, filtered by discipline in place', async ({ page }) => {
  await page.goto('/en');
  const strip = comingUp(page);
  const cards = strip.getByRole('link').filter({ has: page.getByRole('heading', { level: 3 }) });
  await expect(cards.first()).toContainText('Tozeur Desert Endurance');
  await expect(cards.first()).toContainText('Live');
  await expect(strip).toContainText('Hammamet Show Jumping Classic');
  expect(await cards.count()).toBeLessThanOrEqual(7);
  // Beyond five weeks: not yet.
  await expect(strip).not.toContainText('Prix d’Hiver');

  const filters = strip.getByRole('group', { name: 'Discipline' });
  await filters.getByRole('button', { name: 'Racing' }).click();
  await expect(filters.getByRole('button', { name: 'Racing' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(strip).toContainText('Prix de Carthage');
  await expect(strip).toContainText('Ksar Saïd Grand Prix');
  await expect(strip).not.toContainText('Hammamet Show Jumping Classic');
  await expect(strip).not.toContainText('Tozeur Desert Endurance');
  // The stage stays as it was: the filter works in the page.
  await expect(stage(page).getByRole('heading', { level: 1 })).toHaveText(
    'Tozeur Desert Endurance',
  );
  await expect(strip.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
    'href',
    '/en/calendar',
  );
});

test('signed in, the horses followed show where they ride; signed out, there is no panel', async ({
  page,
}) => {
  await page.goto('/en');
  await expect(main(page).getByRole('heading', { name: 'Latest results' })).toBeVisible();
  await expect(main(page).getByRole('heading', { name: 'Following' })).toHaveCount(0);

  await signUpAs(page.request, 'Mona Fan');
  await page.goto('/en');
  const panel = main(page).getByRole('region', { name: 'Following' });
  await expect(panel).toContainText('You’re not following any horses yet');
  await expect(panel.getByRole('link', { name: 'Horses' })).toHaveAttribute('href', '/en/horses');

  for (const horse of ['rih', 'antar', 'zitouna']) {
    const res = await page.request.put(`${API}/me/follows/horse/${sampleHorse(horse)}`);
    expect(res.status()).toBe(200);
  }
  await page.goto('/en');
  const horses = panel.getByRole('listitem');
  await expect(horses).toHaveCount(3);
  await expect(horses.nth(0)).toContainText('Antar');
  await expect(horses.nth(0)).toContainText('Next: Prix de Carthage');
  await expect(horses.nth(1)).toContainText('Rih El Janoub');
  await expect(horses.nth(1)).toContainText('Live');
  await expect(horses.nth(1)).toContainText(/\d+(st|nd|rd|th)/);
  await expect(horses.nth(2)).toContainText('Zitouna');
  await expect(horses.nth(2)).toContainText('No upcoming events');
  await expect(panel.getByRole('link', { name: 'Manage' })).toHaveAttribute('href', '/en/account');
});

test('the latest results show each winner', async ({ page }) => {
  await page.goto('/en');
  const results = main(page).getByRole('region', { name: 'Latest results' });
  const cards = results.getByRole('link').filter({ has: page.getByRole('heading', { level: 3 }) });
  expect(await cards.count()).toBeLessThanOrEqual(4);
  await expect(cards.filter({ hasText: 'Prix d’Automne' })).toContainText('Antar');
  await expect(cards.filter({ hasText: 'La Soukra Autumn Grand Prix' })).toContainText('Zitouna');
  await expect(results.getByRole('link', { name: 'All results' })).toHaveAttribute(
    'href',
    '/en/calendar?tab=results',
  );
});
