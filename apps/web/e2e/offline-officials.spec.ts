import { expect, test, type Browser, type Page } from '@playwright/test';
import { API, officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');

/** Tunisia's wall-clock time (UTC+1 all year), as the app shows it. */
const tunisClock = (ms: number, seconds = true) =>
  new Date(ms + 3_600_000).toISOString().slice(11, seconds ? 19 : 16);

/** A ride under way, and its vet-gate official signed in on a phone of their own. */
async function officialOnPhone(page: Page, browser: Browser, setUp?: (p: Page) => Promise<void>) {
  const { competition, number } = await rideUnderWay(page);
  const phone = await browser.newContext();
  const official = await phone.newPage();
  await setUp?.(official);
  await officialAtGate(official, number);
  const chergui = async () => {
    const res = await page.request.get(`${API}/competitions/${competition.id}/standings`);
    const { standings } = await res.json();
    return standings.find((s: { entry: { bib: number } }) => s.entry.bib === 21);
  };
  return { phone, official, gate: main(official), chergui };
}

test('the officials’ app installs to the home screen and opens with no connection', async ({
  page,
  browser,
}) => {
  const { phone, official, gate } = await officialOnPhone(page, browser);

  const href = await official.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await official.request.get(href!)).json();
  expect(manifest).toMatchObject({
    name: 'Galopia Officials',
    start_url: '/en/officials',
    display: 'standalone',
  });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
  for (const icon of manifest.icons) {
    expect((await official.request.get(icon.src)).status(), icon.src).toBe(200);
  }

  await expect(gate.getByRole('status')).toContainText('Ready to work offline');
  await phone.setOffline(true);
  await official.reload();
  await expect(gate.getByRole('heading', { level: 1 })).toHaveText('Vet gate · 40 km');
  await expect(gate.getByRole('status')).toContainText('No connection');
  // The app opens at its start page too, with no connection.
  await official.goto('/en/officials');
  await expect(gate.getByRole('link', { name: 'Open the gate' })).toBeVisible();
});

test('records made with no connection stay on the phone through a reload and are sent once it returns', async ({
  page,
  browser,
}) => {
  const { phone, official, gate, chergui } = await officialOnPhone(page, browser);
  await expect(gate.getByRole('status')).toContainText('Ready to work offline');

  await phone.setOffline(true);
  const tapped = Date.now();
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await expect(gate.getByRole('button', { name: 'Presented: bib 21' })).toBeVisible();
  await expect(gate.getByRole('status')).toContainText('1 record waiting to send');

  await official.reload();
  await expect(gate.getByRole('status')).toContainText('1 record waiting to send');
  await expect(gate.getByRole('row', { name: /Chergui/ })).toContainText('Not sent yet');
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await expect(gate.getByRole('button', { name: 'Pass: bib 21' })).toBeVisible();
  await expect(gate.getByRole('status')).toContainText('3 records waiting to send');

  const back = Date.now();
  await phone.setOffline(false);
  await expect(gate.getByRole('status')).toContainText('All records sent');
  await expect(gate.getByRole('status')).toContainText(/Last sync \d\d:\d\d:\d\d/);
  await expect(gate.getByRole('row', { name: /Chergui/ })).not.toContainText('Not sent yet');

  // Timed when tapped, not when sent, and stored once (even if an answer was lost on the way).
  const [passage] = (await chergui()).gates;
  expect(Date.parse(passage.arrival)).toBeGreaterThanOrEqual(tapped - 1000);
  expect(Date.parse(passage.arrival)).toBeLessThan(back);
  expect(passage).toMatchObject({ heartRate: 56, presentations: 1 });
});

test('the official clock corrects a phone whose clock is wrong', async ({ page, browser }) => {
  // This phone's clock is three hours slow.
  const { gate, chergui } = await officialOnPhone(page, browser, (p) =>
    p.clock.install({ time: Date.now() - 3 * 3_600_000 }),
  );
  await expect(gate.getByRole('status')).toContainText('Last sync');
  const shown = new RegExp(
    `Official time (${tunisClock(Date.now(), false)}|${tunisClock(Date.now() + 60_000, false)})`,
  );
  // The clock ticks outside the status line, so screen readers aren't told every second.
  await expect(gate.getByRole('timer')).toContainText(shown);

  const tapped = Date.now();
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');
  const [passage] = (await chergui()).gates;
  expect(Math.abs(Date.parse(passage.arrival) - tapped)).toBeLessThan(10_000);
});

test('a time typed by hand is recorded as typed and marked', async ({ page, browser }) => {
  const { gate, chergui } = await officialOnPhone(page, browser);
  const at = Math.floor((Date.now() - 4 * 60_000) / 1000) * 1000;

  await gate.getByRole('button', { name: 'Type the time: bib 21' }).click();
  // A phone's number pad has no colon key: the digits alone will do.
  await gate.getByLabel('Time, typed by hand: bib 21').fill(tunisClock(at).replaceAll(':', ''));
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  const row = gate.getByRole('row', { name: /Chergui/ });
  await expect(row).toContainText(tunisClock(at));
  await expect(row).toContainText('typed by hand');
  await expect(gate.getByRole('status')).toContainText('All records sent');

  const [passage] = (await chergui()).gates;
  expect(passage).toMatchObject({ arrival: new Date(at).toISOString(), handTyped: ['ARRIVAL'] });
  // The next tap is timed by the official clock again: only the arrival carries the mark.
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('58');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await expect(row).toContainText('58 bpm');
  await expect(row.getByText('typed by hand')).toHaveCount(1);
});
