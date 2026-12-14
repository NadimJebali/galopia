import { expect, test, type Page } from '@playwright/test';

const main = (page: Page) => page.getByRole('main');

test('an address with no page says so in the visitor’s language, and offers a way back', async ({
  page,
}) => {
  for (const [path, heading, back] of [
    ['/fr/no-such-page', 'Page introuvable', 'Retour à l’accueil'],
    ['/ar/events/no-such-event', 'الصفحة غير موجودة', 'العودة إلى الصفحة الرئيسية'],
    ['/en/horses/no-such-horse', 'Page not found', 'Back to the home page'],
  ]) {
    const response = await page.goto(path);
    // An unknown address is a 404. An unknown event or horse is found out once the page has begun
    // streaming, when the status is already sent: Next.js marks it noindex instead.
    if (path.includes('no-such-page')) expect(response?.status()).toBe(404);
    else await expect(page.locator('meta[name="robots"][content*="noindex"]')).not.toHaveCount(0);
    await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByRole('banner')).toBeVisible();
    await main(page).getByRole('link', { name: back }).click();
    await expect(page).toHaveURL(new RegExp(`/${path.split('/')[1]}$`));
  }
});
