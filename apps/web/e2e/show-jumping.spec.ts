import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const main = (page: Page) => page.getByRole('main');
const rows = (page: Page) =>
  main(page)
    .getByRole('table')
    .first()
    .getByRole('row')
    .evaluateAll((trs) =>
      trs.slice(1).map((r) => [...r.children].slice(0, 2).map((c) => c.textContent?.trim())),
    );
const strip = (page: Page) => main(page).getByRole('list', { name: 'Fences, knocked in red' });

test('a show-jumping class shows its standings, start order and each pair’s fences on the arena plan', async ({
  page,
}) => {
  await page.goto('/en/events/soukra');
  await main(page).getByRole('link', { name: 'Results' }).click();
  await expect(page).toHaveURL(/\/en\/events\/soukra\?tab=results$/);
  await expect(main(page).getByRole('heading', { level: 2, name: 'CSN 3* 1.40 m' })).toBeVisible();
  await expect(main(page)).toContainText('13 fences · time allowed 82 s');
  await expect(main(page)).toContainText('Jump-off: 7 fences, 50 s');
  await expect
    .poll(() => rows(page))
    .toEqual([
      ['1', 'ZitounaNo. 11 · Karim Haddad'],
      ['2', 'ElissaNo. 12 · Ines Ben Salem'],
      ['3', 'KahenaNo. 13 · Walid Sassi'],
      ['4', 'JugurthaNo. 14 · Mehdi Kammoun'],
      ['5', 'NejmaNo. 15 · Leila Bouaziz'],
      ['6', 'HannibalNo. 16 · Anis Belhaj'],
      ['7', 'SahbiNo. 17 · Amira Chebbi'],
      ['8', 'WardaNo. 18 · Salma Gharbi'],
    ]);
  const sahbi = main(page).getByRole('row', { name: /Sahbi/ });
  await expect(sahbi).toContainText('5 penalties');
  await expect(sahbi).toContainText('82.80');
  await expect(sahbi).toContainText('incl. 1 time penalty');
  await expect(sahbi).toContainText('not in the jump-off');

  // The winner is chosen first: clear in both rounds.
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('Zitouna');
  await expect(strip(page).getByRole('listitem')).toHaveCount(13);

  // Kahena was clear in round 1 and had fence 5 down in the jump-off, over its 7 fences.
  await main(page).getByRole('link', { name: 'Kahena' }).click();
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('Kahena');
  await expect(strip(page)).not.toContainText('knocked down');
  await main(page)
    .getByRole('group', { name: 'Round on the plan' })
    .getByRole('link', { name: 'Jump-off' })
    .click();
  await expect(page).toHaveURL(/round=jump-off/);
  await expect(strip(page).getByRole('listitem')).toHaveCount(7);
  await expect(strip(page).getByRole('listitem').filter({ hasText: 'knocked down' })).toHaveText(
    '55: knocked down',
  );
  await expect(main(page).getByRole('img', { name: /Course plan, jump-off/ })).toBeVisible();

  // Warda didn't jump off; round 1 had fences 7 and 12 down.
  await main(page).getByRole('link', { name: 'Warda' }).click();
  await expect(strip(page).getByRole('listitem')).toHaveCount(13);
  await expect(strip(page).getByRole('listitem').filter({ hasText: 'knocked down' })).toHaveText([
    '77: knocked down',
    '1212: knocked down',
  ]);

  await main(page).getByRole('link', { name: 'Start order' }).click();
  await expect(main(page).getByRole('table', { name: 'Start order: CSN 3* 1.40 m' })).toBeVisible();
  expect((await rows(page)).map((r) => r[0])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test('a show-jumping placing shows in the horse’s and the rider’s history', async ({ page }) => {
  await page.goto('/en/events/soukra?tab=results');
  await main(page).getByRole('link', { name: 'Horse record' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Zitouna');
  const soukra = main(page).getByRole('row', { name: /La Soukra/ });
  await expect(soukra).toContainText('1st');
  await expect(soukra).toContainText('Jump-off: 0 penalties · 39.87 s');

  await page.goBack();
  await main(page).getByRole('link', { name: 'Sahbi' }).click();
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('Sahbi');
  await main(page).getByRole('link', { name: 'Rider profile' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Amira Chebbi');
  const round = main(page).getByRole('row', { name: /La Soukra/ });
  await expect(round).toContainText('7th');
  await expect(round).toContainText('5 penalties · 82.80 s');
});

test('in Arabic the arena plan stays drawn left to right', async ({ page }) => {
  await page.goto('/ar/events/soukra?tab=results');
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('زيتونة');
  const plan = main(page).getByRole('img', { name: /مخطّط المسلك/ });
  await expect(plan).toHaveCSS('direction', 'ltr');
});

test('on a phone the results fit the screen, the table scrolling within it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/events/soukra?tab=results');
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText('Zitouna');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
