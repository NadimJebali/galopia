import { expect, test, type Page } from '@playwright/test';
import { sampleHorse } from './support/samples';

const main = (page: Page) => page.getByRole('main');
const age = (born: number) => new Date().getFullYear() - born;

test('the horses list filters by discipline, age, governorate and name, kept in the address', async ({
  page,
}) => {
  await page.goto('/en');
  await page.getByRole('banner').getByRole('link', { name: 'Horses' }).click();
  await expect(main(page).getByRole('heading', { level: 1, name: 'Horses' })).toBeVisible();
  // Other tests add horses, so the counts below are of filtered lists of seeded ones.
  const count = main(page).getByRole('status');
  await expect(count).toHaveText(/^\d+ horses$/);

  const filters = main(page).getByRole('complementary', { name: 'Filters' });
  await filters.getByRole('link', { name: 'Show jumping' }).click();
  await expect(page).toHaveURL(/[?&]discipline=show-jumping/);
  // Other tests enter show jumpers too, so this list is checked by who is on it.
  await expect(main(page).getByRole('link', { name: /Warda/ })).toBeVisible();
  await expect(main(page).getByRole('link', { name: /Rih El Janoub/ })).toHaveCount(0);
  await filters.getByLabel('Age').selectOption({ label: '12 and over' });
  await expect(page).toHaveURL(/[?&]age=12-plus/);
  await expect(main(page).getByRole('link', { name: /Jugurtha/ })).toBeVisible(); // born 2013
  await expect(main(page).getByRole('link', { name: /Hannibal/ })).toHaveCount(0); // 2017, under 12 until 2029
  await filters.getByLabel('Governorate').selectOption({ label: 'Nabeul' });
  await expect(page).toHaveURL(/[?&]governorate=nabeul/);
  await expect(count).toHaveText('1 horse');
  await expect(main(page).getByRole('link', { name: /Kahena/ })).toBeVisible();

  // The address alone gives the same list, so it can be shared.
  await page.goto('/en/horses?q=zahrat');
  await expect(count).toHaveText('1 horse');
  await expect(filters.getByLabel('Name')).toHaveValue('zahrat');
  await filters.getByLabel('Name').fill('nothing like it');
  await filters.getByLabel('Name').press('Enter');
  await expect(page).toHaveURL(/[?&]q=nothing/);
  await expect(main(page)).toContainText('No horses match');
  await main(page).getByRole('link', { name: 'Clear the filters' }).first().click();
  await expect(page).toHaveURL(/\/en\/horses$/);
  await expect(main(page).getByRole('link', { name: /Rih El Janoub/ })).toBeVisible();
});

test('a horse’s profile shows its facts and history, and leads to its rider', async ({ page }) => {
  await page.goto('/en/horses');
  await main(page)
    .getByRole('link', { name: /Rih El Janoub/ })
    .click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Rih El Janoub');
  const facts = main(page).getByRole('region', { name: 'Facts' });
  await expect(facts).toContainText('Purebred Arabian');
  await expect(facts).toContainText('Gelding · grey');
  await expect(facts).toContainText(`2015 · ${age(2015)} years`);
  await expect(facts).toContainText('Écurie Ben Ammar');
  await expect(facts).toContainText('TUN-E 10472');
  const history = main(page).getByRole('table', { name: 'Competitions' });
  await expect(history.getByRole('row').nth(1)).toContainText('Tozeur Desert Endurance');
  await expect(history.getByRole('row').nth(1)).toContainText('CEI 2* · 120 km');

  await facts.getByRole('link', { name: 'Yassine Ben Ammar' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Yassine Ben Ammar');
  await expect(main(page)).toContainText('Écurie Ben Ammar');
  await expect(main(page)).toContainText('FTSE-04417');
  const horses = main(page).getByRole('region', { name: 'Horses' });
  await expect(horses.getByRole('link', { name: /Rih El Janoub/ })).toBeVisible();
  await expect(main(page)).toContainText('Tozeur Desert Endurance');
});

test('the riders list searches by name and filters by club, kept in the address', async ({
  page,
}) => {
  await page.goto('/en/riders');
  await expect(main(page).getByRole('heading', { level: 1, name: 'Riders' })).toBeVisible();
  const count = main(page).getByRole('status');
  await expect(count).toHaveText(/^\d+ riders$/);
  const filters = main(page).getByRole('complementary', { name: 'Filters' });
  await filters.getByLabel('Club').selectOption({ label: 'Écurie de Douz' });
  await expect(page).toHaveURL(/[?&]club=[0-9a-f-]{36}/);
  await expect(count).toHaveText('2 riders');
  const rows = main(page).getByRole('table').getByRole('row');
  await expect(rows.nth(1)).toContainText('Hichem Jaziri');
  await expect(rows.nth(2)).toContainText('Nour Chaabane');
  await filters.getByLabel('Name').fill('nour');
  await filters.getByLabel('Name').press('Enter');
  await expect(count).toHaveText('1 rider');
  await expect(page).toHaveURL(/[?&]q=nour/);
  await expect(page).toHaveURL(/[?&]club=/);
});

test('the event’s entries lead to the horses and riders', async ({ page }) => {
  await page.goto('/en/events/tozeur?tab=entries');
  await main(page).getByRole('table').getByRole('link', { name: 'Rih El Janoub' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Rih El Janoub');
});

test('in Arabic, a horse’s facts are translated and read right to left', async ({ page }) => {
  await page.goto(`/ar/horses/${sampleHorse('rih')}`);
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('ريح الجنوب');
  const facts = main(page).getByRole('region', { name: 'المعلومات' });
  await expect(facts).toContainText('عربي أصيل');
  await expect(facts).toContainText('إسطبل بن عمار');
  await expect(facts).toHaveCSS('direction', 'rtl');
  await expect(main(page)).not.toContainText(/[٠-٩]/);
});
