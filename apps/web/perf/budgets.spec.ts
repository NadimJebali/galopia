import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { chromium, test } from '@playwright/test';
import { WEB_PORT } from '../e2e/support/env';
import { officialAtGate, rideUnderWay } from '../e2e/support/ride';
import { sampleHorse } from '../e2e/support/samples';

const base = `http://localhost:${WEB_PORT}`;

/**
 * The mid-tier phone the budgets are measured on, as Lighthouse's benchmark index rates it. The
 * CPU is slowed relative to the machine measuring, so each machine is slowed by its own factor
 * to reach it (Lighthouse's docs/throttling.md). Lighthouse's default 4× gives about this on the
 * desktops it was set for (1,500–2,000), and on a CI runner (about 1,350) about 3×.
 */
const PHONE_BENCHMARK = 450;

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
  // One run to rate this machine: Lighthouse saves its benchmark index with every report.
  lhci(['collect', `--url=${base}/en`, '--numberOfRuns=1']);
  const [saved] = readdirSync('.lighthouseci').filter((f) => /^lhr-.*\.json$/.test(f));
  const { benchmarkIndex } = JSON.parse(readFileSync(`.lighthouseci/${saved}`, 'utf8')).environment;
  const slowdown = String(Math.max(1, Math.round((benchmarkIndex / PHONE_BENCHMARK) * 10) / 10));
  console.log(`Benchmark index ${Math.round(benchmarkIndex)}: CPU slowed ${slowdown}×`);

  const pages = [
    '/en',
    '/en/calendar',
    '/en/events/tozeur?tab=live',
    `/en/horses/${sampleHorse('antar')}`,
  ];
  lhci(['collect', ...pages.map((p) => `--url=${base}${p}`)], { LHCI_CPU_SLOWDOWN: slowdown });

  // The officials' gate: a ride under way, and an official signed in at its vet gate.
  const { number } = await rideUnderWay(page);
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  const cookies = await official.context().cookies();
  lhci(['collect', '--additive', `--url=${official.url()}`], {
    LHCI_COOKIE: cookies.map((c) => `${c.name}=${c.value}`).join('; '),
    LHCI_CPU_SLOWDOWN: slowdown,
  });

  // The reports are kept whether or not the budgets hold.
  lhci(['upload']);
  lhci(['assert']);
});
