import { expect, test, type Page } from '@playwright/test';
import { officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const track = (page: Page) => main(page).getByRole('group', { name: /^Course track/ });

test('the course track shows the leader and each rider on course; a tag selects its rider', async ({
  page,
  browser,
}) => {
  const { event, number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const gate = main(official);
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toBeVisible();

  await page.goto(`/en/events/${event.slug}?tab=live`);
  await expect(track(page)).toContainText('VG1 · 40 km');
  await expect(track(page)).toContainText('Finish · 80 km');
  // The broadcast lower-third names the leader.
  const leader = track(page).getByRole('note');
  await expect(leader).toContainText('LEADER');
  await expect(leader).toContainText('#21 CHERGUI');
  await expect(leader).toContainText('40.0 km');
  await expect(leader).toContainText('gate HR 56');

  // Every rider on course has a tag; choosing one opens that rider's panel at once, even when
  // the server is slow to answer (a venue's mobile signal).
  await page.route(/entry=/, async (route) => {
    await new Promise((done) => setTimeout(done, 10_000));
    await route.continue().catch(() => {});
  });
  await expect(track(page).getByRole('link')).toHaveCount(2);
  await track(page).getByRole('link', { name: '#22 Ghibli' }).click();
  await expect(page).toHaveURL(/entry=/, { timeout: 1_000 });
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('Ghibli');
  await expect(track(page).getByRole('link', { name: '#22 Ghibli' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('back and forward move between the riders chosen on the track', async ({ page, browser }) => {
  const { event, number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  await main(official).getByRole('button', { name: 'Arrived: bib 21' }).click();
  await page.goto(`/en/events/${event.slug}?tab=live`);
  const panel = main(page).getByRole('heading', { level: 3 });
  await expect(panel).toHaveText('Chergui'); // the leader's, until one is chosen
  await track(page).getByRole('link', { name: '#22 Ghibli' }).click();
  await expect(panel).toHaveText('Ghibli');
  await track(page).getByRole('link', { name: '#21 Chergui' }).click();
  await expect(panel).toHaveText('Chergui');
  await page.goBack();
  await expect(panel).toHaveText('Ghibli');
  await page.goBack();
  await expect(page).not.toHaveURL(/entry=/);
  await expect(panel).toHaveText('Chergui');
  await page.goForward();
  await expect(panel).toHaveText('Ghibli');
});

test('a horse’s tag stays where the server drew it as the page comes alive', async ({
  page,
  browser,
}) => {
  // Chergui is at the vet gate; Ghibli has no gate yet, so its place is estimated from the time.
  const { event, number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  await main(official).getByRole('button', { name: 'Arrived: bib 21' }).click();
  const address = `/en/events/${event.slug}?tab=live`;

  // As the server draws it: the page without its scripts, so it never comes alive.
  const drawn = await (await browser.newContext()).newPage();
  await drawn.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort());
  await drawn.goto(address);
  const before = await track(drawn).getByRole('link', { name: '#22 Ghibli' }).boundingBox();

  await page.goto(address);
  await page.waitForLoadState('load');
  await page.waitForTimeout(1_000);
  const after = await track(page).getByRole('link', { name: '#22 Ghibli' }).boundingBox();
  const width = (await track(page).boundingBox())!.width;
  // The server guesses the track's width, so the browser's may shift it a little; no more.
  expect(Math.abs(after!.x - before!.x)).toBeLessThan(width * 0.12);
});

test('in Arabic the track runs right to left', async ({ page }) => {
  for (const [locale, startSide] of [
    ['en', 'left'],
    ['ar', 'right'],
  ] as const) {
    await page.goto(`/${locale}/events/tozeur?tab=live`);
    // Gate labels are translated, so find the gates by their distance. The track streams in
    // after the page, and a box isn't waited for, so wait for the gates first.
    const gate = (km: number) => main(page).locator(`[data-gate-km="${km}"]`);
    await expect(gate(40)).toBeVisible();
    await expect(gate(120)).toBeVisible();
    const firstGate = await gate(40).boundingBox();
    const finish = await gate(120).boundingBox();
    expect(firstGate && finish, locale).toBeTruthy();
    if (startSide === 'left') expect(firstGate!.x).toBeLessThan(finish!.x);
    else expect(firstGate!.x).toBeGreaterThan(finish!.x);
  }
});

test('at phone width the tags fan out so no rider on course is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/en/events/tozeur?tab=live');
  const tags = track(page).getByRole('link');
  // The sample ride has six horses still on course (two are out).
  await expect(tags).toHaveCount(6);
  const boxes = await Promise.all((await tags.all()).map((t) => t.boundingBox()));
  for (const [i, a] of boxes.entries()) {
    expect(a!.x).toBeGreaterThanOrEqual(0);
    expect(a!.x + a!.width).toBeLessThanOrEqual(390);
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a!.x + a!.width <= b!.x ||
        b!.x + b!.width <= a!.x ||
        a!.y + a!.height <= b!.y ||
        b!.y + b!.height <= a!.y;
      expect(apart, `tags ${i} overlap`).toBe(true);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('arrows mark places gained or lost since the previous gate', async ({ page }) => {
  // In the sample Tozeur ride, Zahrat El Jerid overtakes Rih El Janoub between VG1 and VG2.
  await page.goto('/en/events/tozeur?tab=live');
  const row = (horse: string) => main(page).getByRole('row').filter({ hasText: horse });
  await expect(row('Zahrat El Jerid').getByText('Up 1 since the previous gate')).toBeAttached();
  await expect(row('Rih El Janoub').getByText('Down 1 since the previous gate')).toBeAttached();
  await expect(row('Layla Tozeur')).not.toContainText('since the previous gate');
});
