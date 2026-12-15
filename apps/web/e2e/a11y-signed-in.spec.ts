import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { axe } from './support/axe';
import { jumpingClass } from './support/jumping';
import { news } from './support/news';
import { race } from './support/race';
import { officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const heading = (page: Page) => main(page).getByRole('heading', { level: 1 });

/**
 * Scans a signed-in page in every language and theme, listing every problem found rather than
 * stopping at the first. `ready` is the page's content, not the loading line that comes first.
 */
async function scanEverywhere(page: Page, path: string, ready: (page: Page) => Locator = heading) {
  const found: string[] = [];
  for (const theme of ['dark', 'light'] as const) {
    await page.addInitScript((t) => localStorage.setItem('galopia-theme', t), theme);
    for (const locale of ['en', 'fr', 'ar'] as const) {
      await page.goto(`/${locale}${path}`);
      await expect(ready(page).first()).toBeVisible();
      found.push(...(await axe(page)).map((v) => `${locale}${path} ${theme} ${v}`));
    }
  }
  expect(found).toEqual([]);
}

test('a fan’s notifications', async ({ page }) => {
  const { email } = await signUpAs(page.request, 'Mona Fan');
  await news(email, 'FINISHED', 5, { position: 2 });
  await scanEverywhere(page, '/notifications', (p) => main(p).getByRole('listitem'));
});

test('the admin page', async ({ page }) => {
  await signUpAs(page.request, 'Amel Admin', 'fan,admin');
  await scanEverywhere(page, '/admin');
});

test('the organiser’s list of events, and a new event', async ({ page }) => {
  await rideUnderWay(page, { start: false });
  await scanEverywhere(page, '/organiser');
  await scanEverywhere(page, '/organiser/events/new');
});

for (const sub of ['', '/history', '/entries', '/course', '/officials', '/records'] as const) {
  test(`an organiser’s endurance ride: ${sub || 'the event'}`, async ({ page }) => {
    test.setTimeout(60_000);
    const { event, competition } = await rideUnderWay(page);
    const path =
      sub === '' || sub === '/history'
        ? `/organiser/events/${event.id}${sub}`
        : `/organiser/events/${event.id}/competitions/${competition.id}${sub}`;
    await scanEverywhere(page, path);
  });
}

test('an organiser’s race card and race result', async ({ page }) => {
  test.setTimeout(60_000);
  const { event, competition } = await race(page, { start: true });
  const base = `/organiser/events/${event.id}/competitions/${competition.id}`;
  await scanEverywhere(page, `${base}/race-card`);
  await scanEverywhere(page, `${base}/race-result`);
});

test('an organiser’s show-jumping class: its course and arena', async ({ page }) => {
  test.setTimeout(60_000);
  const { event, competition } = await jumpingClass(page);
  const base = `/organiser/events/${event.id}/competitions/${competition.id}`;
  await scanEverywhere(page, `${base}/jumping`);
  await scanEverywhere(page, `${base}/arena`);
});

test('an official’s invitations and their gate', async ({ page, browser }) => {
  test.setTimeout(60_000);
  const { number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const gate = new URL(official.url()).pathname.replace(/^\/en/, '');
  await scanEverywhere(official, '/officials');
  await scanEverywhere(official, gate);
});
