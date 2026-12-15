import { expect, test } from '@playwright/test';

test('visiting / sends a new visitor to the English site', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
});

test('a visitor whose browser prefers French still starts in English', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
  await context.close();
});

test('Arabic pages read right to left; French and English left to right', async ({ page }) => {
  await page.goto('/ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.goto('/fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('the header shows the logo, the main sections and the language switch', async ({ page }) => {
  await page.goto('/en');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'Galopia' })).toBeVisible();
  const nav = header.getByRole('navigation');
  for (const section of ['Events', 'Riders', 'Horses', 'Marketplace']) {
    await expect(nav.getByRole('link', { name: section })).toBeVisible();
  }
  await page.goto('/ar');
  const navAr = page.getByRole('banner').getByRole('navigation');
  for (const section of ['التظاهرات', 'الفرسان', 'الخيول', 'السوق']) {
    await expect(navAr.getByRole('link', { name: section })).toBeVisible();
  }
});

test('choosing a language switches the page and is remembered on the next visit', async ({
  page,
}) => {
  await page.goto('/en');
  await page.getByRole('banner').getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL(/\/fr$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.goto('/');
  await expect(page).toHaveURL(/\/fr$/);
});

test('dark is the default theme, and switching to light is remembered', async ({ page }) => {
  await page.goto('/en');
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
});

test('the page wears the Kairouan Broadcast colours in both themes', async ({ page }) => {
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto('/en');
  expect(await ground()).toBe('rgb(13, 14, 24)'); // night indigo
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  expect(await ground()).toBe('rgb(245, 240, 230)'); // warm white
});

test('text is set in Saira, with the Arabic faces for Arabic', async ({ page }) => {
  const fonts = async () => {
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(() => ({
      body: getComputedStyle(document.body).fontFamily,
      heading: getComputedStyle(document.querySelector('h1')!).fontFamily,
    }));
  };
  await page.goto('/en');
  const en = await fonts();
  expect(en.body).toMatch(/Saira/);
  expect(en.heading).toMatch(/Saira Condensed/);
  await page.goto('/ar');
  const ar = await fonts();
  expect(ar.body).toMatch(/IBM Plex Sans Arabic/);
  expect(ar.heading).toMatch(/Noto Kufi Arabic/);
});

test('the logo is never mirrored in Arabic: GAL, horseshoe, PIA from left to right', async ({
  page,
}) => {
  await page.goto('/ar');
  const word = page
    .getByRole('banner')
    .getByRole('link', { name: 'Galopia' })
    .locator('[aria-hidden="true"]')
    .first();
  const xs = await word.evaluate((el) => {
    const centre = (r: DOMRect) => r.left + r.width / 2;
    const textBox = (node: Node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return centre(range.getBoundingClientRect());
    };
    const [gal, shoe, pia] = Array.from(el.childNodes);
    return [textBox(gal!), centre((shoe as Element).getBoundingClientRect()), textBox(pia!)];
  });
  expect(xs[0]).toBeLessThan(xs[1]!);
  expect(xs[1]).toBeLessThan(xs[2]!);
});

test('in Arabic the header mirrors: the logo sits on the right, the switches on the left', async ({
  page,
}) => {
  const sides = async (locale: string) => {
    await page.goto(`/${locale}`);
    const header = page.getByRole('banner');
    const logo = await header.getByRole('link', { name: 'Galopia' }).boundingBox();
    const theme = await header
      .getByRole('button', { name: /mode|clair|sombre|الوضع/ })
      .boundingBox();
    return { logo: logo!.x, switches: theme!.x };
  };
  const en = await sides('en');
  expect(en.logo).toBeLessThan(en.switches);
  const ar = await sides('ar');
  expect(ar.logo).toBeGreaterThan(ar.switches);
});

test('on a phone the page never scrolls sideways and every section stays reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const locale of ['en', 'ar']) {
    await page.goto(`/${locale}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${locale} page overflow`).toBeLessThanOrEqual(0);
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Galopia' })).toBeVisible();
    await expect(header.getByRole('button', { name: /mode|الوضع/ })).toBeInViewport();
    const last = header.getByRole('navigation').getByRole('link').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  }
});

test('on a phone the header keeps the logo and its controls on one row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const locale of ['en', 'ar']) {
    await page.goto(`/${locale}`);
    const header = page.getByRole('banner');
    const signIn = header.getByRole('link', { name: /Sign in|تسجيل الدخول/ });
    await expect(signIn).toBeVisible();
    const [logo, button] = await Promise.all([
      header.getByRole('link', { name: 'Galopia' }).boundingBox(),
      signIn.boundingBox(),
    ]);
    expect(Math.abs(logo!.y + logo!.height / 2 - (button!.y + button!.height / 2))).toBeLessThan(8);
  }
});

test('the health page answers OK while the API does, for uptime checks', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(res.headers()['cache-control']).toContain('no-store');
  expect(await res.json()).toEqual({ status: 'ok' });
});
