import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { sampleHorse, sampleRider } from './support/samples';

const main = (page: Page) => page.getByRole('main');
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const followButton = (page: Page) => main(page).getByRole('button', { name: /^Follow/ });

test('a signed-out visitor is asked to sign in to follow, and comes back to the page', async ({
  page,
}) => {
  const { email } = await signUpAs(page.request, 'Mona Fan');
  await page.context().clearCookies();
  const horse = `/en/horses/${sampleHorse('antar')}`;
  await page.goto(horse);
  await main(page).getByRole('link', { name: 'Follow' }).click();
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  await field(page, 'Email').fill(email);
  await field(page, 'Password').fill('saddle-up-42');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${horse}$`));
  // Back on the page, nothing was followed behind their back.
  await expect(followButton(page)).toHaveAttribute('aria-pressed', 'false');
});

test('a fan follows a horse, a rider and an event, and finds them on My Galopia to unfollow', async ({
  page,
}) => {
  await signUpAs(page.request, 'Mona Fan');
  for (const path of [
    `/en/horses/${sampleHorse('antar')}`,
    `/en/riders/${sampleRider('fares')}`,
    '/en/events/carthage',
  ]) {
    await page.goto(path);
    await expect(followButton(page)).toHaveAttribute('aria-pressed', 'false');
    await followButton(page).click();
    await expect(followButton(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(followButton(page)).toHaveText('Following');
    await page.reload();
    await expect(followButton(page)).toHaveAttribute('aria-pressed', 'true');
  }

  await page
    .getByRole('banner')
    .getByRole('button', { name: /Account menu/ })
    .click();
  await page.getByRole('menuitem', { name: 'My Galopia' }).click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Galopia');
  const group = (name: string) => main(page).getByRole('region', { name });
  await expect(group('Events').getByRole('link', { name: 'Prix de Carthage' })).toBeVisible();
  await expect(group('Horses').getByRole('link', { name: 'Antar' })).toBeVisible();
  await expect(group('Riders').getByRole('link', { name: 'Fares Hamdi' })).toBeVisible();

  await group('Horses').getByRole('button', { name: 'Unfollow Antar' }).click();
  await expect(group('Horses').getByRole('link', { name: 'Antar' })).toHaveCount(0);
  await expect(group('Horses')).toContainText('You don’t follow any horses yet.');
  await page.reload();
  await expect(group('Horses').getByRole('link', { name: 'Antar' })).toHaveCount(0);
  await expect(group('Riders').getByRole('link', { name: 'Fares Hamdi' })).toBeVisible();

  // The page is for signed-in visitors.
  await page.context().clearCookies();
  await page.goto('/en/account');
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Faccount$/);
});

test('the calendar shows what a fan follows, and why each event is there', async ({ page }) => {
  const filters = page.getByRole('complementary', { name: 'Filters' });
  await page.goto('/en/calendar');
  // Only signed-in visitors follow anything.
  await expect(filters.getByRole('link', { name: 'Following' })).toHaveCount(0);

  await signUpAs(page.request, 'Mona Fan');
  await page.goto(`/en/horses/${sampleHorse('antar')}`);
  await followButton(page).click();
  await expect(followButton(page)).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/en/calendar');
  await filters.getByRole('link', { name: 'Following' }).click();
  await expect(page).toHaveURL(/status=following/);
  await expect(filters.getByRole('link', { name: 'Following' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  const carthage = main(page).getByRole('article').filter({ hasText: 'Prix de Carthage' });
  await expect(carthage).toContainText('Antar is entered');
  await expect(main(page).getByRole('link', { name: 'Hammamet Show Jumping Classic' })).toHaveCount(
    0,
  );
});

test('My Galopia and the calendar of what is followed are accessible, in every language and theme', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signUpAs(page.request, 'Mona Fan');
  await page.goto(`/en/horses/${sampleHorse('antar')}`);
  await followButton(page).click();
  await expect(followButton(page)).toHaveAttribute('aria-pressed', 'true');
  for (const theme of ['dark', 'light'] as const) {
    await page.addInitScript((t) => localStorage.setItem('galopia-theme', t), theme);
    for (const locale of ['en', 'fr', 'ar'])
      for (const path of [
        '/account',
        '/calendar?status=following',
        `/horses/${sampleHorse('antar')}`,
      ]) {
        await page.goto(`/${locale}${path}`);
        await main(page).waitFor();
        // The content itself, not the loading line that comes first.
        await expect(
          path === '/account'
            ? main(page).getByRole('heading', { level: 2 }).first()
            : path.startsWith('/calendar')
              ? main(page).getByRole('article').first()
              : main(page).getByRole('button', { name: /./ }).first(),
        ).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map(
            (v) => `${locale}${path} ${theme} ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
          ),
        ).toEqual([]);
      }
  }
});
