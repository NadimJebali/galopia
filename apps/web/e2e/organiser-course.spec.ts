import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { API_PORT } from './support/env';

const main = (page: Page) => page.getByRole('main');
const field = (scope: ReturnType<typeof main>, label: string) =>
  scope.getByLabel(label, { exact: true }).filter({ visible: true });
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

/** An organiser with a 100 km ride, made through the API (cookies follow the host, not the port). */
async function organiserWithRide(page: Page) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = `Sbeitla Ride ${Date.now()}`;
  const res = await page.request.post(`http://localhost:${API_PORT}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'رحلة سبيطلة' },
      venue: { en: 'Sbeitla', fr: 'Sbeïtla', ar: 'سبيطلة' },
      governorate: 'kasserine',
      startDate: day(25),
      endDate: day(25),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEN', distanceKm: 100, startsAt: `${day(25)}T07:00` },
      ],
    },
  });
  expect(res.status()).toBe(201);
  return { name, event: await res.json() };
}

test('an organiser sets the course and rules, and the event page shows them', async ({ page }) => {
  const { name, event } = await organiserWithRide(page);
  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page).getByRole('link', { name: 'Course and rules' }).click();
  await expect(
    main(page).getByRole('heading', { level: 1, name: 'Course and rules' }),
  ).toBeVisible();
  await expect(main(page)).toContainText(
    'not yet confirmed against the current FEI Endurance Rules',
  );
  await expect(field(main(page), 'Heart-rate limit (bpm)')).toHaveValue('64');
  await expect(field(main(page), 'Presentation window (minutes)')).toHaveValue('15');

  const loops = main(page).getByRole('group', { name: /^Loop \d$/ });
  await field(loops.nth(0), 'Distance (km)').fill('40');
  await expect(loops.nth(0)).toContainText('Finish');
  await main(page).getByRole('button', { name: 'Add a loop' }).click();
  // Once it is not the last loop, it ends at a vet gate with the suggested rest.
  await expect(field(loops.nth(0), 'Rest after (minutes)')).toHaveValue('40');
  await field(loops.nth(1), 'Distance (km)').fill('35');
  await main(page).getByRole('button', { name: 'Add a loop' }).click();
  await field(loops.nth(1), 'Rest after (minutes)').fill('30');
  await field(loops.nth(2), 'Distance (km)').fill('25');
  await expect(loops.nth(2)).toContainText('Finish');
  await expect(main(page)).toContainText('100 of 100 km');

  await main(page).getByRole('button', { name: 'Add a checkpoint' }).click();
  await field(main(page).getByRole('group', { name: 'Checkpoint 1' }), 'From the start (km)').fill(
    '20',
  );
  await field(main(page), 'Heart-rate limit (bpm)').fill('62');
  expect(await axe(page)).toEqual([]);
  await main(page).getByRole('button', { name: 'Save course' }).click();
  await expect(page).toHaveURL(new RegExp(`/en/organiser/events/${event.id}$`));

  await page.goto('/en/organiser');
  await main(page)
    .getByRole('link', { name: `View page ${name}` })
    .click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(name);
  await main(page).getByRole('link', { name: 'Course' }).click();
  const rows = main(page).getByRole('table').getByRole('row');
  await expect(rows.nth(1)).toContainText('20 km');
  await expect(rows.nth(1)).toContainText('Vet gate 1');
  await expect(rows.nth(3)).toContainText('Finish');
  await expect(main(page)).toContainText('Heart-rate limit 62 bpm');
});

test('the course editor explains a course that does not add up, before saving', async ({
  page,
}) => {
  const { event } = await organiserWithRide(page);
  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page).getByRole('link', { name: 'Course and rules' }).click();
  const loops = main(page).getByRole('group', { name: /^Loop \d$/ });
  await field(loops.nth(0), 'Distance (km)').fill('60');
  await main(page).getByRole('button', { name: 'Add a checkpoint' }).click();
  await field(main(page).getByRole('group', { name: 'Checkpoint 1' }), 'From the start (km)').fill(
    '70',
  );
  await main(page).getByRole('button', { name: 'Save course' }).click();

  const alert = main(page).getByRole('alert');
  await expect(alert).toContainText('The loops add up to 60 km, but the competition is 100 km.');
  await expect(alert).toContainText(
    'Each checkpoint must be before the finish, and not on a vet gate.',
  );
  expect(await axe(page)).toEqual([]);
});
