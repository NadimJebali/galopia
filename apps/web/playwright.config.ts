import { defineConfig, devices } from '@playwright/test';
import { API_PORT, E2E_DATABASE_URL, WEB_PORT } from './e2e/support/env';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? 'github' : 'list',
  globalSetup: './e2e/support/global-setup.ts',
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /home-without-live|journey/,
    },
    // An event day whose ride leads the home page, so it runs alone once the others are done.
    {
      name: 'journey',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /journey/,
      dependencies: ['chromium'],
    },
    // Needs no ride live anywhere, so it runs last of all.
    {
      name: 'last',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /home-without-live/,
      dependencies: ['journey'],
    },
  ],
  // CI serves the builds made by the step before; locally the API and a web dev server start here.
  webServer: [
    {
      command: ci ? 'node ../api/dist/main.js' : 'pnpm --filter @galopia/api start',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        API_PORT: String(API_PORT),
        DATABASE_URL: E2E_DATABASE_URL,
        WEB_URL: `http://localhost:${WEB_PORT}`,
      },
      reuseExistingServer: !ci,
      timeout: 180_000,
    },
    {
      command: ci
        ? `pnpm exec next start --port ${WEB_PORT}`
        : `pnpm exec next dev --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/`,
      env: { API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: !ci,
      timeout: 180_000,
    },
  ],
});
