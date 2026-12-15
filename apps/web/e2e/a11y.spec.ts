import { expect, test } from '@playwright/test';
import { sampleHorse, sampleRider } from './support/samples';
import { axe } from './support/axe';

for (const path of [
  '',
  '/calendar',
  '/events/tozeur',
  '/events/tozeur?tab=course',
  '/events/tozeur?tab=entries',
  '/events/tozeur?tab=live',
  '/events/hammamet?tab=results',
  '/events/hammamet?tab=results&view=order',
  '/events/soukra?tab=results',
  '/events/carthage?tab=card',
  '/events/automne?tab=result',
  '/events/kairouan-nov?tab=live',
  '/horses',
  '/horses?q=nothing-like-it',
  `/horses/${sampleHorse('rih')}`,
  '/riders',
  `/riders/${sampleRider('yassine')}`,
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
  '/no-such-page',
]) {
  for (const theme of ['dark', 'light'] as const) {
    for (const locale of ['en', 'fr', 'ar'] as const) {
      test(`/${locale}${path} has no accessibility violations (${theme})`, async ({ page }) => {
        await page.addInitScript((t) => localStorage.setItem('galopia-theme', t), theme);
        await page.goto(`/${locale}${path}`);
        await page.getByRole('main').waitFor();
        // The home page's panels load after its heading.
        if (path === '')
          await page.getByRole('main').getByRole('heading', { level: 2 }).first().waitFor();
        expect(await axe(page)).toEqual([]);
      });
    }
  }
}
