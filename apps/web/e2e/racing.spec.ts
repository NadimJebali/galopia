import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const main = (page: Page) => page.getByRole('main');
const rows = (page: Page, table: string) =>
  main(page)
    .getByRole('table', { name: table })
    .getByRole('row')
    .evaluateAll((trs) =>
      trs.slice(1).map((r) => [...r.children].map((c) => c.textContent?.trim() ?? '')),
    );

test('a race card lists the runners with their draw, jockey, silks, weight, rating and form', async ({
  page,
}) => {
  await page.goto('/en/events/carthage');
  await main(page).getByRole('link', { name: 'Race card' }).click();
  await expect(page).toHaveURL(/\/en\/events\/carthage\?tab=card$/);
  await expect(main(page)).toContainText('1,600 m');
  await expect(main(page)).toContainText('10 runners');
  await expect(main(page)).toContainText('Good to firm');
  await expect(main(page)).toContainText('There are no odds and no betting.');
  // No result yet: the race hasn't been run.
  await expect(main(page).getByRole('link', { name: 'Result', exact: true })).toHaveCount(0);

  const card = await rows(page, 'Race card: Flat · 4-year-olds');
  expect(card).toHaveLength(10);
  // No., silks, horse and jockey, trainer, draw, weight, rating, form
  expect(card[0]).toEqual(['1', '', 'AntarFares Hamdi', 'Mounir Bey', '6', '58 kg', '92', '1']);
  expect(card[3]).toEqual([
    '4',
    '',
    'MabroukAymen Toumi',
    'Lassaad Gharbi',
    '1',
    '56 kg',
    '84',
    '4',
  ]);
  expect(card[6]![7]).toBe('—'); // Wassim hasn't raced on Galopia
  await expect(
    main(page).getByRole('img', { name: 'Silks: red, cream hoop' }).first(),
  ).toBeVisible();

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test('a race’s result shows the finishing order, the distances between horses and the times', async ({
  page,
}) => {
  await page.goto('/en/events/automne');
  await main(page).getByRole('link', { name: 'Result', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/events\/automne\?tab=result$/);
  await expect(main(page)).toContainText('Final result');
  expect(await rows(page, 'Result: Flat · Purebred Arabians')).toEqual([
    ['1', '', 'AntarFares Hamdi', '—', '2:14.6'],
    ['2', '', 'SaqrBilel Arfaoui', '¾ L', '2:14.7'],
    ['3', '', 'ShamsMoez Jlassi', '2 L', '2:14.9'],
    ['4', '', 'MabroukAymen Toumi', '1½ L', '2:15.2'],
    ['5', '', 'FajrNizar Ayari', 'neck', '2:15.3'],
    ['6', '', 'DhahabSlim Baccouche', '3 L', '2:15.8'],
  ]);
  const ladder = main(page).getByRole('img', { name: /^Finishing order/ });
  await expect(ladder).toBeVisible();
  await expect(ladder).toContainText('Antar');
  await expect(ladder).toContainText('Dhahab');

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  // The winner's record shows the race.
  await main(page).getByRole('table').getByRole('link', { name: 'Antar' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Antar');
  await expect(main(page).getByRole('row', { name: /Prix d’Automne/ })).toContainText('1st');
  await expect(main(page).getByRole('row', { name: /Prix d’Automne/ })).toContainText('2:14.6');
});

test('no odds, prices or betting language on the racing pages, in any language', async ({
  page,
}) => {
  const words =
    /\b(odds|bets?|betting|bookmakers?|tipsters?|cotes?|paris|parier|pronostics?)\b|رهان|مراهن|احتمالات/i;
  for (const locale of ['en', 'fr', 'ar']) {
    for (const path of ['/events/carthage?tab=card', '/events/automne?tab=result']) {
      await page.goto(`/${locale}${path}`);
      await expect(main(page).getByRole('table')).toBeVisible();
      // Every word shown or read aloud, but for the note that says there is none.
      const text = await main(page).evaluate((m) => {
        const words: string[] = [];
        const walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode())
          if (!n.parentElement?.closest('[data-no-betting]')) words.push(n.textContent ?? '');
        m.querySelectorAll('[aria-label]').forEach((n) =>
          words.push(n.getAttribute('aria-label')!),
        );
        return words.join(' ');
      });
      expect(text, `${locale}${path}`).not.toMatch(words);
      await expect(main(page).locator('[data-no-betting]')).toHaveCount(1);
    }
  }
});

test('on a phone the race card fits the screen, the table scrolling within it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/events/automne?tab=result');
  await expect(main(page).getByRole('table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
