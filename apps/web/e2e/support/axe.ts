import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * The page's accessibility problems, one "rule: elements" line each; none is an empty list.
 * It waits for the page's title first. When a page updates in place (a refresh after an action,
 * a navigation), Next.js streams the new title in after the content, so a scan at once can land
 * in the moment the page has none: a busy server makes that moment long enough to hit.
 */
export async function axe(page: Page, { include }: { include?: string } = {}) {
  await expect(page).toHaveTitle(/\S/);
  const scan = new AxeBuilder({ page });
  if (include) scan.include(include);
  return (await scan.analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );
}
