import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';

const main = (page: Page) => page.getByRole('main');
const field = (page: Page, label: string) =>
  main(page).getByLabel(label, { exact: true }).filter({ visible: true });
/** Tunisia's date N days from today. */
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );

test('an admin makes someone an organiser, and can take the role back', async ({
  page,
  playwright,
}) => {
  const elsewhere = await playwright.request.newContext({ baseURL: 'http://localhost:3100' });
  const olfa = await signUpAs(elsewhere, 'Olfa Hammami');
  await signUpAs(page.request, 'Amira Admin', 'fan,admin');

  await page.goto('/en');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /Account menu/ })
    .click();
  await page.getByRole('menuitem', { name: 'Admin' }).click();
  await expect(page).toHaveURL(/\/en\/admin$/);

  await field(page, 'Find an account').fill(olfa.email);
  await main(page).getByRole('button', { name: 'Search' }).click();
  const row = main(page).getByRole('listitem').filter({ hasText: 'Olfa Hammami' });
  await expect(row).toContainText(olfa.email);
  await expect(row).not.toContainText('Organiser');

  await row.getByRole('button', { name: 'Make organiser' }).click();
  await expect(row.getByText('Organiser', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Remove organiser' }).click();
  await expect(row.getByRole('button', { name: 'Make organiser' })).toBeVisible();
  await expect(row.getByText('Organiser', { exact: true })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
});

test('an organiser creates an event with two competitions, finds it in the calendar, then edits it', async ({
  page,
}) => {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  await page.goto('/en');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /Account menu/ })
    .click();
  await page.getByRole('menuitem', { name: 'Organiser area' }).click();
  await expect(main(page).getByRole('heading', { level: 1, name: 'Your events' })).toBeVisible();
  await main(page).getByRole('link', { name: 'New event' }).click();

  const name = `Sbeitla Spring Endurance ${Date.now()}`;
  await field(page, 'Name in English').fill(name);
  await field(page, 'Name in French').fill('Endurance de printemps de Sbeïtla');
  await field(page, 'Name in Arabic').fill('تحمّل ربيع سبيطلة');
  await field(page, 'Venue in English').fill('Sbeitla ruins course');
  await field(page, 'Venue in French').fill('Parcours des ruines de Sbeïtla');
  await field(page, 'Venue in Arabic').fill('مسلك آثار سبيطلة');
  await field(page, 'Governorate').selectOption({ label: 'Kasserine' });
  await field(page, 'First day').fill(day(20));
  await field(page, 'Last day').fill(day(21));
  await field(page, 'Description in English').fill('Two days among the ruins.');

  const competitions = main(page).getByRole('group', { name: /^Competition \d$/ });
  const first = competitions.nth(0);
  await first.getByLabel('Discipline').selectOption({ label: 'Endurance' });
  await first.getByLabel('Class').fill('CEI 2*');
  await first.getByLabel('Distance (km)').fill('120');
  await first.getByLabel('Starts').fill(`${day(20)}T06:30`);
  await main(page).getByRole('button', { name: 'Add a competition' }).click();
  const second = competitions.nth(1);
  await second.getByLabel('Class').fill('CEN');
  await second.getByLabel('Distance (km)').fill('80');
  await second.getByLabel('Starts').fill(`${day(21)}T07:00`);
  expect(await axe(page)).toEqual([]);
  await main(page).getByRole('button', { name: 'Create event' }).click();

  await expect(page).toHaveURL(/\/en\/organiser$/);
  const listed = main(page).getByRole('listitem').filter({ hasText: name });
  await expect(listed).toContainText('Kasserine');
  await expect(listed).toContainText('2 competitions');

  await page.goto('/en/calendar');
  await expect(main(page).getByRole('article').filter({ hasText: name })).toBeVisible();

  await page.goto('/en/organiser');
  await main(page)
    .getByRole('listitem')
    .filter({ hasText: name })
    .getByRole('link', { name: 'Edit' })
    .click();
  await expect(field(page, 'Name in English')).toHaveValue(name);
  // The address is only known at request time here; the language links still follow it.
  await expect(page.getByRole('banner').getByRole('link', { name: 'Français' })).toHaveAttribute(
    'href',
    /^\/fr\/organiser\/events\/[0-9a-f-]{36}$/,
  );
  await expect(competitions).toHaveCount(2);
  await field(page, 'Name in English').fill(`${name} Classic`);
  await competitions.nth(1).getByRole('button', { name: 'Remove' }).click();
  await main(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/en\/organiser$/);
  await expect(
    main(page)
      .getByRole('listitem')
      .filter({ hasText: `${name} Classic` }),
  ).toContainText('1 competition');
});

test('the event form says what is missing before anything is sent', async ({ page }) => {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  await page.goto('/en/organiser/events/new');
  await field(page, 'Name in English').fill('Half-written event');
  await field(page, 'First day').fill(day(20));
  await field(page, 'Last day').fill(day(19));
  await main(page).getByRole('button', { name: 'Create event' }).click();
  const alert = main(page).getByRole('alert');
  await expect(alert).toContainText('Give the name in English, French and Arabic.');
  await expect(alert).toContainText('The last day cannot be before the first.');
  await expect(alert).toContainText('Each competition needs a class and a start time.');
  await expect(page).toHaveURL(/\/organiser\/events\/new$/);
});

test('the organiser area is only for organisers, and the admin page only for admins', async ({
  page,
}) => {
  await page.goto('/en/organiser');
  await expect(page).toHaveURL(/\/en\/sign-in$/);

  await signUpAs(page.request, 'Farid Fan');
  await page.goto('/en/organiser');
  await expect(main(page)).toContainText('This area is for event organisers.');
  await page.goto('/en/admin');
  await expect(main(page)).toContainText('This page is for Galopia’s admins.');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /Account menu/ })
    .click();
  await expect(page.getByRole('menuitem', { name: 'Organiser area' })).toHaveCount(0);
});

test('the event form reads right to left in Arabic, and passes an accessibility scan', async ({
  page,
}) => {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  await page.goto('/ar/organiser/events/new');
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveCSS('direction', 'rtl');
  await expect(field(page, 'الاسم بالإنجليزية')).toHaveAttribute('dir', 'ltr');
  await expect(field(page, 'الاسم بالعربية')).toHaveAttribute('dir', 'rtl');
  expect(await axe(page)).toEqual([]);
});
