import { execFileSync } from 'node:child_process';
import { chromium, test } from '@playwright/test';
import { WEB_PORT } from '../e2e/support/env';
import { officialAtGate, rideUnderWay } from '../e2e/support/ride';
import { sampleHorse } from '../e2e/support/samples';

const base = `http://localhost:${WEB_PORT}`;

/** Runs a Lighthouse CI command with perf/lighthouserc.cjs; throws if it fails. */
const lhci = (args: string[], env: Record<string, string> = {}) =>
  execFileSync('pnpm', ['exec', 'lhci', ...args, '--config=perf/lighthouserc.cjs'], {
    env: { ...process.env, CHROME_PATH: chromium.executablePath(), ...env },
    stdio: 'inherit',
  });

test('each page stays within its budget on a mid-range phone over slow 4G', async ({
  page,
  browser,
}) => {
  test.setTimeout(30 * 60_000);
  const pages = [
    '/en',
    '/en/calendar',
    '/en/events/tozeur?tab=live',
    `/en/horses/${sampleHorse('antar')}`,
  ];
  lhci(['collect', ...pages.map((p) => `--url=${base}${p}`)]);

  // The officials' gate: a ride under way, and an official signed in at its vet gate.
  const { number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const cookies = await official.context().cookies();
  lhci(['collect', '--additive', `--url=${official.url()}`], {
    LHCI_COOKIE: cookies.map((c) => `${c.name}=${c.value}`).join('; '),
  });

  // The reports are kept whether or not the budgets hold.
  lhci(['upload']);
  lhci(['assert']);
});
