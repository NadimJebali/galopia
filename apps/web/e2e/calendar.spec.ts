import { expect, test } from '@playwright/test';

// The sample events are seeded relative to today: Tozeur is live today, Hammamet is in 5 days,
// Douz in 19, and three events finished in the last few weeks.

test('the Events link opens the calendar, which lists upcoming events in date order', async ({
  page,
}) => {
  await page.goto('/en');
  await page.getByRole('banner').getByRole('link', { name: 'Events' }).click();
  await expect(page).toHaveURL(/\/en\/calendar$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();

  const headings = page.getByRole('article').getByRole('heading', { level: 4 });
  await expect(headings.first()).toHaveText('Tozeur Desert Endurance'); // the list streams in
  const names = await headings.allTextContents();
  expect(names.slice(0, 3)).toEqual([
    'Tozeur Desert Endurance',
    'Hammamet Show Jumping Classic',
    'Prix de Carthage',
  ]);
  expect(names).toContain('Douz Sahara Endurance');
  expect(names).not.toContain('La Soukra Autumn Grand Prix'); // finished
});

/** Today in Tunisia, shifted by some days, as YYYY-MM-DD. */
const tunisDay = (offset = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' }).format(
    Date.now() + offset * 86_400_000,
  );

test('each month has a grid marking the days with events, today included', async ({ page }) => {
  await page.goto('/en/calendar');
  const month = new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Tunis',
  }).format(Date.now());
  const section = page.getByRole('region', { name: month });
  await expect(section).toBeVisible();

  const todayCell = section.getByTitle('Tozeur Desert Endurance');
  await expect(todayCell).toHaveText(String(Number(tunisDay().slice(8))));
  const hammamet = page.getByRole('main').getByTitle('Hammamet Show Jumping Classic');
  await expect(hammamet).toHaveText(String(Number(tunisDay(5).slice(8))));
});

test('the Arabic calendar is in Arabic, with Western digits', async ({ page }) => {
  await page.goto('/ar/calendar');
  await expect(page.getByRole('heading', { level: 1, name: 'الرزنامة' })).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText('تحمّل صحراء توزر');
  await expect(page.getByRole('article').first()).toContainText('توزر'); // governorate

  const text = await page.getByRole('main').innerText();
  expect(text).toMatch(/[0-9]/);
  expect(text).not.toMatch(/[٠-٩۰-۹]/); // Arabic-Indic digits
});

test('sample events are labelled as sample data', async ({ page }) => {
  await page.goto('/fr/calendar');
  await expect(page.getByRole('main').getByText('Données fictives')).toBeVisible();
});

test('mixed Latin text such as "CEI 2*" keeps its order in Arabic', async ({ page }) => {
  await page.goto('/ar/calendar');
  const row = page.getByRole('article').filter({ hasText: 'تحمّل صحراء توزر' });
  const level = row.getByText('CEI 2*', { exact: true });
  const box = await level.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el.firstChild!);
    const chars = (el.textContent ?? '').split('').map((_, i) => {
      r.setStart(el.firstChild!, i);
      r.setEnd(el.firstChild!, i + 1);
      return r.getBoundingClientRect().left;
    });
    return { star: chars.at(-1)!, c: chars[0]! };
  });
  expect(box.star).toBeGreaterThan(box.c); // "*" drawn after "CEI 2", not before it
});

test('each event shows where and when: venue, governorate and Tunis time', async ({ page }) => {
  await page.goto('/en/calendar');
  const row = page.getByRole('article').filter({ hasText: 'Hammamet Show Jumping Classic' });
  await expect(row).toContainText('Hammamet equestrian centre, Nabeul · 14:30');
});
