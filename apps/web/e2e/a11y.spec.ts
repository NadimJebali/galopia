import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const theme of ['dark', 'light'] as const) {
  for (const locale of ['en', 'fr', 'ar'] as const) {
    test(`the shell has no accessibility violations (${locale}, ${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('galopia-theme', t), theme);
      await page.goto(`/${locale}`);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      );
    });
  }
}
