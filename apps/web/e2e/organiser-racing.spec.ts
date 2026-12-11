import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { race } from './support/race';

const main = (page: Page) => page.getByRole('main');
type Runner = {
  entry: { horse: { name: { en: string } } };
  trainer: string | null;
  draw: number | null;
  weightKg: number | null;
  rating: number | null;
  silks: { colour: string; secondColour: string | null; pattern: string } | null;
  result: {
    position: number | null;
    outcome: string;
    margin: string | null;
    time: number | null;
  } | null;
};
const byHorse = (runners: Runner[]) =>
  Object.fromEntries(runners.map((r) => [r.entry.horse.name.en, r])) as Record<string, Runner>;

test('an organiser makes the race card: distance, going, the draw, and each runner’s details', async ({
  page,
}) => {
  const r = await race(page);
  await page.goto(`/en/organiser/events/${r.event.id}`);
  await main(page).getByRole('link', { name: 'Race card' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Race card');

  await main(page).getByLabel('Distance (m)').fill('1800');
  await main(page).getByLabel('Going').selectOption({ label: 'Soft' });
  await main(page).getByRole('button', { name: 'Draw at random' }).click();
  const draws = await Promise.all(
    ['Zarzis', 'Borj', 'Sabra', 'Medjez'].map((h) =>
      main(page).getByLabel(`Draw for ${h}`).inputValue(),
    ),
  );
  expect(draws.map(Number).sort()).toEqual([1, 2, 3, 4]);
  await main(page).getByLabel('Trainer of Zarzis').fill('Kamel Jaziri');
  await main(page).getByLabel('Weight for Zarzis (kg)').fill('56.5');
  await main(page).getByLabel('Rating for Zarzis').fill('80');
  await main(page)
    .getByLabel('Silks colour for Zarzis', { exact: true })
    .selectOption({ label: 'Royal blue' });
  await main(page).getByLabel('Silks pattern for Zarzis').selectOption({ label: 'Sash' });
  await main(page).getByLabel('Second silks colour for Zarzis').selectOption({ label: 'Gold' });
  await expect(main(page).getByRole('img', { name: 'Silks: royal blue, gold sash' })).toBeVisible();

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await main(page).getByRole('button', { name: 'Save the race card' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/organiser/events/${r.event.id}$`));
  const saved = await r.view();
  expect(saved).toMatchObject({ distanceM: 1800, going: 'SOFT' });
  const zarzis = byHorse(saved.runners).Zarzis!;
  expect(zarzis).toMatchObject({ trainer: 'Kamel Jaziri', weightKg: 56.5, rating: 80 });
  expect(zarzis.silks).toEqual({ colour: '#1D5F8C', secondColour: '#E2A72E', pattern: 'SASH' });
  expect(zarzis.draw).toBe(Number(draws[0]));
});

test('an organiser enters the result once the race is run, then corrects it', async ({ page }) => {
  const r = await race(page);
  await page.goto(`/en/organiser/events/${r.event.id}`);
  // Before the off there's no result to enter.
  await expect(main(page).getByRole('link', { name: /^Result/ })).toHaveCount(0);
  await page.request.post(`${r.base}/start`);
  await page.reload();
  await main(page)
    .getByRole('link', { name: /^Result/ })
    .click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Result');

  // Borj won from Zarzis by a neck, Sabra 1½ lengths back; Medjez pulled up.
  const order = main(page).getByRole('list', { name: 'Finishing order' });
  await order.getByRole('button', { name: 'Move Borj up' }).click();
  await expect(order.getByRole('listitem').first()).toContainText('Borj');
  await main(page).getByLabel('Time for Borj').fill('1:52.4');
  await main(page).getByLabel('Distance behind for Zarzis').selectOption({ label: 'Neck' });
  await main(page).getByLabel('Distance behind for Sabra').selectOption({ label: 'Lengths' });
  await main(page).getByLabel('Lengths for Sabra').selectOption({ label: '1½' });
  await main(page).getByLabel('Outcome for Medjez').selectOption({ label: 'Pulled up' });
  await expect(main(page).getByLabel('Distance behind for Borj')).toBeDisabled();

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await main(page).getByRole('button', { name: 'Save the result' }).click();
  await expect(main(page)).toContainText('Result saved.');
  let runners = byHorse((await r.view()).runners);
  expect(runners.Borj!.result).toMatchObject({ position: 1, time: 112.4 });
  expect(runners.Zarzis!.result).toMatchObject({ position: 2, margin: 'NECK' });
  expect(runners.Sabra!.result).toMatchObject({ position: 3, margin: 'LENGTHS' });
  expect(runners.Medjez!.result).toMatchObject({ position: null, outcome: 'PULLED_UP' });

  // On the photo, Sabra dead-heated for second.
  await page.reload();
  await expect(main(page).getByLabel('Lengths for Sabra')).toHaveValue('1.5');
  await main(page).getByLabel('Distance behind for Sabra').selectOption({ label: 'Dead heat' });
  await main(page).getByRole('button', { name: 'Save the result' }).click();
  await expect(main(page)).toContainText('Result saved.');
  runners = byHorse((await r.view()).runners);
  expect(runners.Sabra!.result).toMatchObject({ position: 2, margin: 'DEAD_HEAT' });

  // A winner without a time is refused, with the reason.
  await main(page).getByLabel('Time for Borj').fill('');
  await main(page).getByRole('button', { name: 'Save the result' }).click();
  await expect(main(page).getByRole('alert')).toContainText('The winner’s time is needed');
});
