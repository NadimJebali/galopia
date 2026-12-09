import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );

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
