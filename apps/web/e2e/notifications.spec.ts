import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { db } from './support/db';

const main = (page: Page) => page.getByRole('main');
const bell = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Notifications/ });

/** A sample endurance entry, with its event, vet gate, horse and rider. */
async function sampleEntry() {
  const { rows } = await db.query(`
    SELECT e.id AS "entryId", e."competitionId", ev.slug, g.id AS "gateId",
           h.name->>'en' AS horse, r.name->>'en' AS rider, h.name AS "horseName", r.name AS "riderName"
    FROM "Entry" e
    JOIN "Competition" c ON c.id = e."competitionId"
    JOIN "Event" ev ON ev.id = c."eventId"
    JOIN "Gate" g ON g."competitionId" = c.id AND g.kind = 'VET_GATE'
    JOIN "Horse" h ON h.id = e."horseId"
    JOIN "Rider" r ON r.id = e."riderId"
    WHERE c.discipline = 'ENDURANCE'
    ORDER BY e.id LIMIT 1`);
  return rows[0];
}

/** News for an account, as the API sends it, `minutesAgo` minutes old. */
async function news(email: string, kind: string, minutesAgo: number, fields: object = {}) {
  const entry = await sampleEntry();
  const f = {
    entryId: entry.entryId,
    gateId: null,
    reason: null,
    position: null,
    placings: null,
    ...fields,
  };
  await db.query(
    `INSERT INTO "Notification" (id, "userId", kind, "competitionId", "entryId", "gateId", reason, position, placings, "createdAt")
     SELECT gen_random_uuid(), u.id, $2, $3, $4, $5, $6, $7, $8, now() - make_interval(mins => $9)
     FROM "User" u WHERE u.email = $1`,
    [
      email,
      kind,
      entry.competitionId,
      f.entryId,
      f.gateId,
      f.reason,
      f.position,
      f.placings && JSON.stringify(f.placings),
      minutesAgo,
    ],
  );
  return entry;
}

test('a fan finds the news of what they follow under the bell; opening it reads them', async ({
  page,
}) => {
  const { email } = await signUpAs(page.request, 'Mona Fan');
  const entry = await sampleEntry();
  // 31 older moments, so the list has a second page.
  for (let i = 0; i < 31; i++) await news(email, 'GATE_PASSED', 60 + i, { gateId: entry.gateId });
  await news(email, 'OUT', 30, { gateId: entry.gateId, reason: 'FTQ_ME' });
  await news(email, 'FINISHED', 20, { position: 2 });
  await news(email, 'RESULTS', 10, {
    entryId: null,
    placings: [
      { entryId: entry.entryId, horse: entry.horseName, rider: entry.riderName, position: 2 },
    ],
  });

  await page.goto('/en/calendar');
  await expect(bell(page)).toHaveAccessibleName('Notifications: 34 unread');
  await expect(bell(page)).toContainText('9+');
  await bell(page).click();
  await expect(page).toHaveURL(/\/en\/notifications$/);
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Notifications');

  const items = main(page).getByRole('list').getByRole('listitem');
  await expect(items).toHaveCount(30);
  // Newest first, each worded from its facts and marked new on this visit.
  await expect(items.nth(0)).toContainText('Results are out');
  await expect(items.nth(0)).toContainText(`${entry.horse} with ${entry.rider}: 2nd`);
  await expect(items.nth(1)).toContainText(`${entry.horse} finished 2nd`);
  await expect(items.nth(2)).toContainText(`${entry.horse} is out at the vet gate`);
  await expect(items.nth(2)).toContainText('metabolic');
  await expect(items.nth(3)).toContainText(`${entry.horse} passed the vet gate`);
  await expect(items.nth(0)).toContainText('New');
  await expect(items.nth(1).getByRole('link')).toHaveAttribute(
    'href',
    `/en/events/${entry.slug}?tab=live&entry=${entry.entryId}`,
  );
  await expect(items.nth(0).getByRole('link')).toHaveAttribute(
    'href',
    `/en/events/${entry.slug}?tab=results`,
  );

  // Read now: the bell has no count, and a second visit marks nothing new.
  await expect(bell(page)).toHaveAccessibleName('Notifications');
  await page.reload();
  await expect(items.first()).toBeVisible();
  await expect(main(page).getByText('New', { exact: true })).toHaveCount(0);

  await main(page).getByRole('link', { name: 'Older notifications' }).click();
  await expect(items).toHaveCount(4);
  await expect(main(page).getByRole('link', { name: 'Older notifications' })).toHaveCount(0);
  await main(page).getByRole('link', { name: 'Newest notifications' }).click();
  await expect(items).toHaveCount(30);
});

test('news that comes in later is counted on the bell as the fan moves around', async ({
  page,
}) => {
  const { email } = await signUpAs(page.request, 'Sami Fan');
  await page.goto('/en/calendar');
  await expect(bell(page)).toHaveAccessibleName('Notifications');
  await news(email, 'FINISHED', 1, { position: 1 });
  await page.getByRole('banner').getByRole('link', { name: 'Horses' }).click();
  await expect(bell(page)).toHaveAccessibleName('Notifications: 1 unread');
  await expect(bell(page)).toContainText('1');
});

test('a fan chooses on My Galopia which news they hear about', async ({ page }) => {
  await signUpAs(page.request, 'Lina Fan');
  await page.goto('/en/account');
  const settings = main(page).getByRole('group', { name: 'Notifications' });
  const gates = settings.getByRole('switch', { name: 'A horse passes a vet gate' });
  for (const name of [
    'A horse passes a vet gate',
    'A horse is out',
    'A horse finishes',
    'Results are published',
  ]) {
    await expect(settings.getByRole('switch', { name })).toBeChecked();
  }
  await gates.click();
  await expect(gates).not.toBeChecked();
  await expect(settings.getByRole('status')).toHaveText('Saved');
  await page.reload();
  await expect(gates).not.toBeChecked();
  await expect(settings.getByRole('switch', { name: 'A horse is out' })).toBeChecked();
});

test('notifications need an account, and the page passes an accessibility scan', async ({
  page,
}) => {
  await page.goto('/en/notifications');
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fnotifications/);
  await expect(page.getByRole('banner').getByRole('link', { name: /^Notifications/ })).toHaveCount(
    0,
  );

  const { email } = await signUpAs(page.request, 'Omar Fan');
  await news(email, 'FINISHED', 5, { position: 1 });
  await page.goto('/ar/notifications');
  await expect(main(page).getByRole('listitem')).toHaveCount(1);
  const scan = await new AxeBuilder({ page }).include('main').analyze();
  expect(scan.violations).toEqual([]);
});
