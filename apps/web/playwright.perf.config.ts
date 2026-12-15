import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The performance budgets (perf/), on the same servers and sample data as the browser tests.
 * Run after a build: `pnpm test:perf` (with CI=1 locally, to measure the built app).
 */
export default defineConfig({
  ...base,
  testDir: './perf',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  projects: [{ name: 'performance', use: { ...devices['Desktop Chrome'] } }],
});
