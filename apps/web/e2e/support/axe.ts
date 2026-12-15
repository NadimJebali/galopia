import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Every message's key ("horseFacts.breed"), as next-intl shows it when the browser lacks it. */
const keysOf = (messages: object, prefix = ''): string[] =>
  Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : keysOf(value, `${prefix + key}.`),
  );
const MESSAGE_KEYS = new Set(
  keysOf(JSON.parse(readFileSync(join(__dirname, '../../messages/en.json'), 'utf8'))),
);

/**
 * The page's accessibility problems, one "rule: elements" line each; none is an empty list.
 * Message keys shown in place of their text count too ("message key: horseFacts.breed").
 * It waits for the page's title first. When a page updates in place (a refresh after an action,
 * a navigation), Next.js streams the new title in after the content, so a scan at once can land
 * in the moment the page has none: a busy server makes that moment long enough to hit.
 */
export async function axe(page: Page, { include }: { include?: string } = {}) {
  await expect(page).toHaveTitle(/\S/);
  const scan = new AxeBuilder({ page });
  if (include) scan.include(include);
  const words = (await page.locator('body').innerText()).split(/[^\w.]+/);
  const keys = words
    .map((word) => word.replace(/\.+$/, ''))
    .filter((word) => MESSAGE_KEYS.has(word));
  return [
    ...(await scan.analyze()).violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
    ),
    ...[...new Set(keys)].map((key) => `message key: ${key}`),
  ];
}
