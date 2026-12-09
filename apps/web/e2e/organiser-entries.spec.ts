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
const csvFile = (...lines: string[]) => ({
  name: 'entries.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(lines.join('\n') + '\n'),
});

/**
 * An organiser's event with an 80 km ride, made through the API, open on its entries page.
 * The riders and horses here are not the seeded samples, which other tests describe.
 */
async function entriesPage(page: Page) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = `Nefta Ride ${Date.now()}`;
  const res = await page.request.post(`http://localhost:${API_PORT}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'رحلة نفطة' },
      venue: { en: 'Nefta', fr: 'Nefta', ar: 'نفطة' },
      governorate: 'tozeur',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'ENDURANCE', class: 'CEI 1*', distanceKm: 80, startsAt: `${day(30)}T07:00` },
      ],
    },
  });
  expect(res.status()).toBe(201);
  const event = await res.json();
  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page).getByRole('link', { name: 'Entries' }).click();
  await expect(main(page).getByRole('heading', { level: 1, name: 'Entries' })).toBeVisible();
  return { event, name };
}

test('an organiser checks an entry list, fixes it, and imports it', async ({ page }) => {
  await entriesPage(page);
  await expect(main(page)).toContainText('No entries yet');
  const upload = field(main(page), 'Entry list (CSV)');

  await upload.setInputFiles(
    csvFile(
      'bib;rider;horse;club',
      '14;Amine Ferchichi;Najm El Sahel;Écurie Ferchichi',
      '14;Sonia Mabrouk;Warda;Haras de Nefta',
      ';Walid Chebbi;;Écurie de Kebili',
    ),
  );
  await main(page).getByRole('button', { name: 'Check the file' }).click();
  const report = main(page).getByRole('region', { name: 'Check of entries.csv' });
  await expect(report).toContainText('1 row ready, 2 to fix');
  await expect(report).toContainText('Bib 14 is also on line 2.');
  await expect(report).toContainText('No horse name.');
  await expect(report).toContainText('Nothing has been saved.');
  await expect(main(page).getByRole('button', { name: /^Import/ })).toHaveCount(0);
  expect(await axe(page)).toEqual([]);

  await upload.setInputFiles(
    csvFile(
      'bib;rider;horse;club',
      '14;Amine Ferchichi;Najm El Sahel;Écurie Ferchichi',
      '7;Sonia Mabrouk;Warda;Haras de Nefta',
      ';Walid Chebbi;Rihana;Écurie de Kebili',
    ),
  );
  await main(page).getByRole('button', { name: 'Check the file' }).click();
  await expect(report).toContainText('3 rows ready');
  await main(page).getByRole('button', { name: 'Import 3 entries' }).click();

  const entries = main(page).getByRole('table', { name: 'Entries' }).getByRole('row');
  await expect(entries).toHaveCount(4);
  await expect(entries.nth(1)).toContainText('Sonia Mabrouk');
  await expect(entries.nth(3)).toContainText('Walid Chebbi');
  await expect(main(page)).not.toContainText('No entries yet');
});

test('an organiser assigns bibs, withdraws an entry and adds one by hand', async ({ page }) => {
  const { event, name } = await entriesPage(page);
  await field(main(page), 'Entry list (CSV)').setInputFiles(
    csvFile('bib,rider,horse', '7,Sonia Mabrouk,Warda', ',Walid Chebbi,Rihana'),
  );
  await main(page).getByRole('button', { name: 'Check the file' }).click();
  await main(page).getByRole('button', { name: 'Import 2 entries' }).click();
  const entries = main(page).getByRole('table', { name: 'Entries' });

  // A bib that is taken is refused; a free one is saved.
  await field(entries, 'Bib for Walid Chebbi').fill('7');
  await entries.getByRole('button', { name: 'Save bib for Walid Chebbi' }).click();
  await expect(main(page).getByRole('alert')).toContainText('Bib 7 is already taken.');
  await field(entries, 'Bib for Walid Chebbi').fill('22');
  await entries.getByRole('button', { name: 'Save bib for Walid Chebbi' }).click();
  await expect(entries.getByRole('row').nth(2)).toContainText('Walid Chebbi');
  await expect(field(entries, 'Bib for Walid Chebbi')).toHaveValue('22');

  await entries.getByRole('button', { name: 'Withdraw Sonia Mabrouk' }).click();
  await expect(entries.getByRole('row').nth(1)).toContainText('Withdrawn');
  await expect(entries.getByRole('button', { name: 'Reinstate Sonia Mabrouk' })).toBeVisible();

  const add = main(page).getByRole('region', { name: 'Add an entry' });
  await field(add.getByRole('group', { name: 'Rider' }), 'Name').fill('Leila Abidi');
  await field(add.getByRole('group', { name: 'Rider' }), 'Name in Arabic').fill('ليلى العبيدي');
  await field(add.getByRole('group', { name: 'Horse' }), 'Name').fill('Sirocco');
  await field(add.getByRole('group', { name: 'Club' }), 'Name').fill('Club équestre de Nefta');
  await field(add, 'Bib').fill('3');
  await add.getByRole('button', { name: 'Add the entry' }).click();
  await expect(entries.getByRole('row').nth(1)).toContainText('Leila Abidi');
  expect(await axe(page)).toEqual([]);

  // The public page shows the list, withdrawn entry included.
  await page.goto(`/en/events/${event.slug}?tab=entries`);
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(name);
  const rows = main(page).getByRole('table').getByRole('row');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText('Leila Abidi');
  await expect(rows.nth(2)).toContainText('Withdrawn');
});
