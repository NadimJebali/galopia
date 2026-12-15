import { expect, test, type Page } from '@playwright/test';

const main = (page: Page) => page.getByRole('main');
const rowTexts = (page: Page) =>
  main(page)
    .getByRole('table')
    .first()
    .getByRole('row')
    .evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent?.trim())));

test('the calendar links to an event, whose course tab lists each loop and gate with distances', async ({
  page,
}) => {
  await page.goto('/en/calendar');
  await main(page).getByRole('link', { name: 'Tozeur Desert Endurance' }).click();
  await expect(page).toHaveURL(/\/en\/events\/tozeur$/);
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Tozeur Desert Endurance');

  await main(page).getByRole('link', { name: 'Course' }).click();
  await expect(page).toHaveURL(/\/en\/events\/tozeur\?tab=course$/);
  await expect(
    main(page).getByRole('heading', { level: 2, name: 'CEI 2* · 120 km' }),
  ).toBeVisible();
  await expect
    .poll(() => rowTexts(page))
    .toEqual([
      ['Loop', 'Distance', 'From the start', 'Checkpoints', 'Ends at', 'Rest'],
      ['Loop 1', '40 km', '40 km', '—', 'Vet gate 1', '40 min'],
      ['Loop 2', '30 km', '70 km', '—', 'Vet gate 2', '40 min'],
      ['Loop 3', '30 km', '100 km', '—', 'Vet gate 3', '30 min'],
      ['Loop 4', '20 km', '120 km', '—', 'Finish', '—'],
    ]);
  await expect(main(page)).toContainText(
    'Heart-rate limit 64 bpm. Present to the vets within 15 minutes of arriving at a vet gate, and within 20 minutes at the final inspection.',
  );
});

test('in Arabic the course reads right to left, with Western digits', async ({ page }) => {
  await page.goto('/ar/events/tozeur?tab=course');
  const table = main(page).getByRole('table').first();
  await expect(table).toHaveCSS('direction', 'rtl');
  await expect(table.getByRole('row').nth(1)).toContainText('40 كم');
  await expect(table).not.toContainText(/[٠-٩]/);
});

// The page streams, so a missing event keeps status 200 (see docs/decisions.md): it shows the
// not-found page and tells search engines not to index it.
test('an event that does not exist shows the not-found page', async ({ page }) => {
  await page.goto('/en/events/no-such-event');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    'Page not found',
  );
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});

test('the entries tab lists bib, rider, horse and club', async ({ page }) => {
  await page.goto('/en/events/tozeur');
  await main(page).getByRole('link', { name: 'Entries' }).click();
  await expect(page).toHaveURL(/\/en\/events\/tozeur\?tab=entries$/);
  const rows = main(page).getByRole('table').getByRole('row');
  await expect(rows.first()).toContainText('Bib');
  await expect(rows.nth(1)).toContainText('3');
  await expect(rows.nth(1)).toContainText('Salma Gharbi');
  await expect(rows.nth(5)).toContainText('Yassine Ben Ammar');
  await expect(rows.nth(5)).toContainText('Rih El Janoub');
  await expect(rows.nth(5)).toContainText('Écurie Ben Ammar');
  await expect(rows).toHaveCount(9);

  await page.goto('/ar/events/tozeur?tab=entries');
  await expect(main(page).getByRole('table').getByRole('row').nth(5)).toContainText(
    'ياسين بن عمار',
  );
});
