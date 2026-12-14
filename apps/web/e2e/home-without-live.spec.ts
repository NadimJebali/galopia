import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { db } from './support/db';

// Runs after every other test (playwright.config.ts): it needs no ride under way anywhere.
test('without a live ride, the home page leads with the next event', async ({ page }) => {
  await db.query(`UPDATE "Event" SET status = 'FINISHED' WHERE status = 'LIVE' OR NOT "isSample"`);
  try {
    await page.goto('/en');
    const next = page.getByRole('main').getByRole('region', { name: 'Next event' });
    await expect(next.getByRole('heading', { level: 1 })).toHaveText(
      'Hammamet Show Jumping Classic',
    );
    await expect(next).toContainText('Show jumping');
    await expect(next).toContainText('Hammamet equestrian centre');
    await expect(next).toContainText('in 5 days');
    await expect(next).toContainText('No entries yet');
    await expect(page.getByRole('main').getByRole('region', { name: 'Live now' })).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Live timing, top eight' })).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
      [],
    );
    await next.getByRole('link', { name: 'Open event' }).click();
    await expect(page).toHaveURL(/\/en\/events\/hammamet$/);
  } finally {
    // The samples as they were; what the other tests made is cleared by the next run.
    await db.query(`UPDATE "Event" SET status = 'LIVE' WHERE slug = 'tozeur' AND "isSample"`);
  }
});
