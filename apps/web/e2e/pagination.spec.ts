import { expect, test, type Page } from '@playwright/test';
import { db } from './support/db';
import { race } from './support/race';

const main = (page: Page) => page.getByRole('main');
/** A word no sample name has, so a search finds only what a test made. */
const token = () =>
  `Zq${Array.from({ length: 5 }, () => 'bcdfghjklmnpqrstvwxz'[Math.floor(Math.random() * 20)]).join('')}`;

/** `count` horses or riders named "<token> 01" and on, made straight in the database. */
async function make(table: 'Horse' | 'Rider', word: string, count: number) {
  await db.query(
    `INSERT INTO "${table}" (id, name, "nameKey")
     SELECT gen_random_uuid(),
            jsonb_build_object('en', $1 || ' ' || lpad(i::text, 2, '0'),
                               'fr', $1 || ' ' || lpad(i::text, 2, '0'),
                               'ar', $1 || ' ' || lpad(i::text, 2, '0')),
            lower($1) || ' ' || lpad(i::text, 2, '0')
     FROM generate_series(1, $2::int) AS i`,
    [word, count],
  );
}

test('the horses list shows 30 at a time, then more on asking, keeping the search', async ({
  page,
}) => {
  const word = token();
  await make('Horse', word, 40);
  await page.goto(`/en/horses?q=${word}`);
  await expect(main(page).getByRole('status')).toHaveText('40 horses');
  const cards = main(page).getByRole('list').getByRole('link');
  await expect(cards).toHaveCount(30);
  await expect(cards.first()).toHaveText(new RegExp(`${word} 01`));
  await main(page).getByRole('button', { name: 'Show more horses' }).click();
  await expect(cards).toHaveCount(40);
  await expect(cards.last()).toHaveText(new RegExp(`${word} 40`));
  // Keyboard users carry on from the first new horse.
  await expect(cards.nth(30)).toBeFocused();
  await expect(main(page).getByRole('button', { name: 'Show more horses' })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`\\?q=${word}$`));
});

test('the riders list shows 30 at a time, then more on asking', async ({ page }) => {
  const word = token();
  await make('Rider', word, 35);
  await page.goto(`/en/riders?q=${word}`);
  await expect(main(page).getByRole('status')).toHaveText('35 riders');
  const rows = main(page)
    .getByRole('row')
    .filter({ has: page.getByRole('link') });
  await expect(rows).toHaveCount(30);
  await main(page).getByRole('button', { name: 'Show more riders' }).click();
  await expect(rows).toHaveCount(35);
  await expect(rows.nth(30).getByRole('link')).toBeFocused();
  await expect(main(page).getByRole('button', { name: 'Show more riders' })).toHaveCount(0);
});

test('an event’s change history shows the latest 100 changes, then older ones', async ({
  page,
}) => {
  const { event } = await race(page);
  await db.query(
    `INSERT INTO "Change" (id, "eventId", at, "actorId", subject, "subjectId", action, after)
     SELECT gen_random_uuid(), e.id, now() - interval '1 hour' + i * interval '1 second',
            e."organiserId", 'EVENT', e.id, 'UPDATED', jsonb_build_object('note', 'n' || i)
     FROM "Event" e, generate_series(1, 120) AS i WHERE e.id = $1`,
    [event.id],
  );
  const { rows } = await db.query('SELECT count(*)::int AS n FROM "Change" WHERE "eventId" = $1', [
    event.id,
  ]);
  const total: number = rows[0].n;
  await page.goto(`/en/organiser/events/${event.id}/history`);
  const changes = main(page).getByRole('table').locator('tbody > tr');
  await expect(changes).toHaveCount(100);
  await main(page).getByRole('link', { name: 'Older changes' }).click();
  await expect(page).toHaveURL(/before=/);
  await expect(changes).toHaveCount(total - 100);
  await expect(main(page).getByRole('link', { name: 'Older changes' })).toHaveCount(0);
  await main(page).getByRole('link', { name: 'Newest changes' }).click();
  await expect(changes).toHaveCount(100);
});
