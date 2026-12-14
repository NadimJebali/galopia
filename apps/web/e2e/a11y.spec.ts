import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { sampleHorse, sampleRider } from './support/samples';

for (const path of [
  '',
  '/calendar',
  '/events/tozeur',
  '/events/tozeur?tab=course',
  '/events/tozeur?tab=entries',
  '/events/tozeur?tab=live',
  '/horses',
  '/horses?q=nothing-like-it',
  `/horses/${sampleHorse('rih')}`,
  '/riders',
  `/riders/${sampleRider('yassine')}`,
  '/sign-in',
  '/sign-up',
  '/forgot-password',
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
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
        ).toEqual([]);
      });
    }
  }
}
