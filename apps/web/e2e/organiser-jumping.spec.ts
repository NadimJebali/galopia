import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { jumpingClass } from './support/jumping';

const main = (page: Page) => page.getByRole('main');

test('an organiser lays out the course: fences in order, those in the jump-off, and where they stand', async ({
  page,
}) => {
  const c = await jumpingClass(page, { course: false, start: false });
  await page.goto(`/en/organiser/events/${c.event.id}`);
  await main(page).getByRole('link', { name: 'Course plan' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Course plan');

  await main(page).getByLabel('Time allowed (s)', { exact: true }).fill('72');
  await main(page).getByLabel('Jump-off time allowed (s)').fill('45');
  const add = main(page).getByRole('button', { name: 'Add a fence' });
  await add.click();
  await add.click();
  await add.click();
  const fences = main(page).getByRole('list', { name: 'Fences, in the order jumped' });
  await expect(fences.getByRole('listitem')).toHaveCount(3);
  await fences.getByLabel('Type of fence 2').selectOption('OXER');
  await fences.getByLabel('Number of fence 3').fill('3a');
  await fences.getByLabel('Fence 1 in the jump-off').check();
  await fences.getByLabel('Fence 3a in the jump-off').check();
  await fences.getByRole('button', { name: 'Turn fence 1 clockwise' }).click();

  // On the plan, a fence moves a metre for each arrow key.
  const handle = main(page).getByRole('button', { name: /^Fence 2 on the plan/ });
  await handle.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await expect(main(page).getByRole('group', { name: 'Course plan' })).toBeVisible();

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await main(page).getByRole('button', { name: 'Save the course' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/organiser/events/${c.event.id}$`));
  const saved = await c.jumping();
  expect(saved).toMatchObject({ timeAllowedS: 72, jumpOffTimeAllowedS: 45 });
  const [one, two, three] = saved.fences;
  expect(saved.fences.map((f: { number: string }) => f.number)).toEqual(['1', '2', '3a']);
  expect(one).toMatchObject({ inJumpOff: true, angle: 15 });
  expect(two).toMatchObject({ type: 'OXER', inJumpOff: false });
  expect(three.inJumpOff).toBe(true);
  // Each new fence starts beside the last; fence 2 then moved 3 m right and 1 m up.
  expect(two.x - one.x).toBe(10 + 3);
  expect(two.y - one.y).toBe(-1);
});

test('an organiser draws the start order and enters each round; the class is placed as entered', async ({
  page,
}) => {
  const c = await jumpingClass(page, { start: false });
  await page.goto(`/en/organiser/events/${c.event.id}`);
  await main(page).getByRole('link', { name: 'Start order and results' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Start order and results');

  const order = main(page).getByRole('list', { name: 'Start order' });
  await main(page).getByRole('button', { name: 'Draw at random' }).click();
  await expect(order.getByRole('listitem')).toHaveCount(3);
  // Then put Tamra first, by hand.
  const drawn = await order.getByRole('listitem').allTextContents();
  for (let i = drawn.findIndex((n) => n.includes('Tamra')); i > 0; i--) {
    await order.getByRole('button', { name: 'Move Tamra up' }).click();
  }
  await expect(order.getByRole('listitem').first()).toContainText('Tamra');
  await main(page).getByRole('button', { name: 'Save the start order' }).click();
  await expect(main(page)).toContainText('Start order saved.');
  expect(
    (await c.jumping()).standings.map((s: { startOrder: number }) => s.startOrder).sort(),
  ).toEqual([1, 2, 3]);
  await expect(main(page)).toContainText('Results are entered once the class has started.');

  await page.request.post(`${c.base}/start`);
  await page.reload();
  const enter = async (horse: string, round: 'Round 1' | 'Jump-off') => {
    await main(page)
      .getByRole('row', { name: new RegExp(horse) })
      .getByRole('button', { name: `${round}: ${horse}` })
      .click();
    return main(page).getByRole('form', { name: `${round}, ${horse}` });
  };

  // Ramla and Sirocco are clear; Tamra knocks fence 2 and has a refusal.
  let form = await enter('Ramla', 'Round 1');
  await form.getByLabel('Time (s)').fill('58.31');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Ramla/ })).toContainText('0 · 58.31');
  form = await enter('Sirocco', 'Round 1');
  await form.getByLabel('Time (s)').fill('61.2'); // 2 time penalties over the 60 s allowed
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Sirocco/ })).toContainText('2 · 61.20');
  // Corrected: it was 59.90, clear.
  form = await enter('Sirocco', 'Round 1');
  await expect(form.getByLabel('Time (s)')).toHaveValue('61.2');
  await form.getByLabel('Time (s)').fill('59.9');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Sirocco/ })).toContainText('0 · 59.90');
  form = await enter('Tamra', 'Round 1');
  await form.getByRole('button', { name: 'Fence 2' }).click();
  await form.getByLabel('A refusal').check();
  await form.getByLabel('Time (s)').fill('63');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Tamra/ })).toContainText('11 · 63.00');

  // The jump-off is over its own fences, for the two clear rounds only.
  await expect(
    main(page)
      .getByRole('row', { name: /Tamra/ })
      .getByRole('button', { name: /Jump-off/ }),
  ).toHaveCount(0);
  form = await enter('Sirocco', 'Jump-off');
  await expect(form.getByRole('button', { name: /^Fence/ })).toHaveText(['1', '3', '5']);
  await form.getByRole('button', { name: 'Fence 3' }).click();
  await form.getByLabel('Time (s)').fill('35.5');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Sirocco/ })).toContainText('4 · 35.50');
  form = await enter('Ramla', 'Jump-off');
  await form.getByLabel('Retired').check();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(main(page).getByRole('row', { name: /Ramla/ })).toContainText('Retired');

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  // Sirocco wins on 4 in the jump-off; Ramla, retired there, is still second; then Tamra.
  const places = Object.fromEntries(
    (await c.jumping()).standings.map(
      (s: { entry: { horse: { name: { en: string } } }; position: number }) => [
        s.entry.horse.name.en,
        s.position,
      ],
    ),
  );
  expect(places).toEqual({ Sirocco: 1, Ramla: 2, Tamra: 3 });
  await expect(
    main(page)
      .getByRole('row', { name: /Sirocco/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('1');
});
