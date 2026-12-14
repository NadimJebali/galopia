import { expect, test, type Page } from '@playwright/test';
import { MADE_BY_A_TEST } from './support/names';

// Sample events (seeded relative to today): upcoming Tozeur (endurance, live), Hammamet and
// Sousse (show jumping), Carthage, Ksar Saïd GP and Hiver (racing, Manouba), Douz and Kairouan
// (endurance), Monastir (show jumping); finished Automne (-8 days), La Soukra (-9), Kairouan (-22).

/**
 * The listed event names; a retrying assertion, since the list streams in after navigation.
 * Events other tests make (named with uniqueName's timestamp) are left out: they come and go.
 */
const expectEvents = (page: Page, names: string[]) =>
  expect(
    page
      .getByRole('article')
      .filter({ hasNotText: MADE_BY_A_TEST })
      .getByRole('heading', { level: 4 }),
  ).toHaveText(names);

const SHOW_JUMPING = [
  'Hammamet Show Jumping Classic',
  'Sousse Winter Jumping Cup',
  'Monastir Indoor Jumping',
];

test('choosing a discipline narrows the list and grids, and the address keeps it across a reload', async ({
  page,
}) => {
  await page.goto('/en/calendar');
  const filters = page.getByRole('complementary', { name: 'Filters' });
  await filters.getByRole('link', { name: 'Show jumping' }).click();

  await expect(page).toHaveURL(/\/en\/calendar\?discipline=show-jumping$/);
  await expectEvents(page, SHOW_JUMPING);
  await expect(filters.getByRole('link', { name: 'Show jumping' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  // The count says how many are listed, other tests' events included.
  await expect(page.getByRole('main').getByRole('status')).toHaveText(
    `${await page.getByRole('article').count()} events`,
  );
  await expect(page.getByTitle('Tozeur Desert Endurance')).toHaveCount(0); // gone from the grid too

  await page.reload();
  await expectEvents(page, SHOW_JUMPING);
});

test('governorate and status filters combine through the address', async ({ page }) => {
  await page.goto('/en/calendar');
  // The drop-down works once the page's script has loaded; retry until it has.
  await expect(async () => {
    await page.getByRole('combobox', { name: 'Governorate' }).selectOption({ label: 'Manouba' });
    await expect(page).toHaveURL(/governorate=manouba/, { timeout: 1_000 });
  }).toPass();
  await expectEvents(page, ['Prix de Carthage', 'Ksar Saïd Grand Prix', 'Prix d’Hiver']);

  await page.goto('/en/calendar?governorate=manouba&status=live');
  await expectEvents(page, []);
  await page.goto('/en/calendar?status=live');
  await expectEvents(page, ['Tozeur Desert Endurance']);
});

test('the results tab lists past events, newest first', async ({ page }) => {
  await page.goto('/en/calendar');
  await page.getByRole('link', { name: 'Results' }).click();
  await expect(page).toHaveURL(/tab=results/);
  await expectEvents(page, ['Prix d’Automne', 'La Soukra Autumn Grand Prix', 'Kairouan Endurance']);
});

test('when nothing matches, the page says so and offers to clear the filters', async ({ page }) => {
  await page.goto('/fr/calendar?discipline=racing&governorate=tozeur');
  const message = page.getByRole('main').getByText('Aucune épreuve ne correspond à ces filtres');
  await expect(message).toBeVisible();
  await message.locator('..').getByRole('link', { name: 'Effacer les filtres' }).click();
  await expect(page).toHaveURL(/\/fr\/calendar$/);
  await expect(page.getByRole('article')).not.toHaveCount(0);
});
