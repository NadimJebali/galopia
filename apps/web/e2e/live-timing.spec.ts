import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );

test('an official records horses at the vet gate, and the live timing shows them as they come', async ({
  page,
  browser,
}) => {
  // No rest at the vet gate: a horse that passes may leave at once.
  const { event, number, finishNumber } = await rideUnderWay(page, { restMinutes: 0 });
  // A fan has the live timing open before anything is recorded, and never reloads it.
  await page.goto(`/en/events/${event.slug}`);
  await main(page).getByRole('link', { name: 'Live timing' }).click();
  await expect(main(page)).toContainText('No times recorded yet');
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const gate = main(official);

  await gate.getByRole('button', { name: 'Arrived: bib 22' }).click();
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  // The vets' reasons are the FEI's 16 codes, after the placeholder.
  await expect(gate.getByLabel('Reason: bib 21').getByRole('option')).toHaveCount(17);
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 22').fill('70');
  await gate.getByRole('button', { name: 'Presented: bib 22' }).click();
  // Over the limit: the FEI allows one more presentation, in the same time.
  const row22 = gate.getByRole('row', { name: /Ghibli/ });
  await expect(row22).toContainText('Over 64 bpm: one more presentation');
  await expect(gate.getByRole('button', { name: 'Pass: bib 22' })).toHaveCount(0);
  await gate.getByLabel('Heart rate again (bpm): bib 22').fill('68');
  await gate.getByRole('button', { name: 'Presented again: bib 22' }).click();
  // Still over with no presentation left: out at once, no reason to choose.
  await expect(row22).toContainText('Out · Metabolic (FTQ-ME)');
  await expect(gate.getByRole('button', { name: 'Presented again: bib 22' })).toHaveCount(0);
  const row21 = gate.getByRole('row', { name: /Chergui/ });
  await expect(row21).toContainText('56');
  await expect(row21).toContainText('Pass');
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toBeVisible();

  await expect(await axe(official)).toEqual([]);
  // Officials use phones: the gate's table scrolls within the page, not the page itself.
  await official.setViewportSize({ width: 390, height: 800 });
  expect(await official.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await official.setViewportSize({ width: 1280, height: 720 });

  const table = main(page).getByRole('table', { name: /Live timing/ });
  const rows = table.getByRole('row');
  await expect(rows.nth(1)).toContainText('1');
  await expect(rows.nth(1)).toContainText('Chergui');
  await expect(rows.nth(1)).toContainText('Sami Douzi');
  await expect(rows.nth(1)).toContainText('On hold at VG1, out at');
  await expect(rows.nth(1)).toContainText('56');
  await expect(rows.nth(1)).toContainText('40.0');
  await expect(rows.nth(2)).toContainText('Ghibli');
  await expect(rows.nth(2)).toContainText('Out at VG1: metabolic (FTQ-ME)');
  await expect(main(page)).toContainText('Updated at');
  await expect(await axe(page)).toEqual([]);

  // Leaving the vet gate puts the horse back on the course.
  await gate.getByRole('button', { name: 'Departed: bib 21' }).click();
  await expect(gate.getByRole('row', { name: /Chergui/ })).not.toContainText('Departed:');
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

test('a fan who loses the connection sees it quietly reconnect, then catch up', async ({
  page,
  browser,
}) => {
  const { event, number } = await rideUnderWay(page);
  const stream = '**/api/competitions/*/stream*';
  await page.route(stream, (route) => route.abort('internetdisconnected'));
  await page.goto(`/en/events/${event.slug}?tab=live`);
  const status = main(page).getByRole('status').filter({ hasText: 'Reconnecting' });
  await expect(status).toBeVisible();
  await expect(main(page).getByRole('alert')).toHaveCount(0);

  // A record made while the fan is cut off shows once the connection is back.
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  await main(official).getByRole('button', { name: 'Arrived: bib 21' }).click();
  await expect(main(official).getByRole('row', { name: /Chergui/ })).not.toContainText('Arrived:');
  await page.unroute(stream);
  const chergui = main(page).getByRole('row', { name: /Chergui/ });
  await expect(chergui).toContainText('Waiting for the vets at VG1', { timeout: 15_000 });
  await expect(status).toBeHidden();
  await expect(main(page)).toContainText('Updated at');
});
