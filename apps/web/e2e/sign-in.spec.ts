import { expect, test, type Page } from '@playwright/test';
import { latestEmailTo } from './support/mailpit';

/** A form field by its label. Next keeps the previous page in the document (hidden) for instant
 *  back navigation, so only visible fields count. */
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

const unique = () => `rider-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

async function createAccount(page: Page, email: string, password = 'saddle-up-42') {
  await page.goto('/en/sign-up');
  await field(page, 'Full name').fill('Salma Gharbi');
  await field(page, 'Email').fill(email);
  await field(page, 'Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/en$/);
}

const accountMenu = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /Account menu/ });

test('a visitor creates an account from the header, sees their account menu and signs out', async ({
  page,
}) => {
  const email = unique();
  await page.goto('/en');
  await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/en\/sign-up$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Join Galopia' })).toBeVisible();
  await createAccount(page, email);

  await accountMenu(page).click();
  // The account's name and email head what the menu opens.
  const menu = page.getByRole('banner').getByRole('group', { name: 'Salma Gharbi' });
  await expect(menu).toContainText(email);
  await menu.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();

  await page.reload(); // still signed out after a reload
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('sign-in explains what went wrong', async ({ page }) => {
  const email = unique();
  await createAccount(page, email);
  await accountMenu(page).click();
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();

  await page.goto('/en/sign-in');
  await field(page, 'Email').fill('not-an-email');
  await field(page, 'Password').fill('whatever');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'Enter an email address like name@example.com.',
  );

  await field(page, 'Email').fill(email);
  await field(page, 'Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'That email and password don’t match. Check them, or reset your password.',
  );

  await field(page, 'Password').fill('saddle-up-42');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(accountMenu(page)).toBeVisible();
});

test('a forgotten password is reset through the emailed link, in French', async ({ page }) => {
  const email = unique();
  await createAccount(page, email, 'old-password-1');
  await accountMenu(page).click();
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();

  await page.goto('/fr/sign-in');
  await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Réinitialiser le mot de passe' }),
  ).toBeVisible();
  await field(page, 'E-mail').fill(email);
  await page.getByRole('button', { name: 'Envoyer le lien' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText(
    'nous avons envoyé un lien',
  );

  const mail = await latestEmailTo(email);
  expect(mail.Subject).toBe('Réinitialiser votre mot de passe Galopia');
  await page.goto(mail.Text.match(/https?:\/\/\S+/)![0]);
  await expect(page).toHaveURL(/\/fr\/reset-password\?token=/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Choisir un nouveau mot de passe' }),
  ).toBeVisible();
  await field(page, 'Nouveau mot de passe').fill('new-password-2');
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(page).toHaveURL(/\/fr\/sign-in\?reset=done$/);
  await expect(page.getByRole('main').getByRole('status')).toContainText(
    'Votre mot de passe a été changé',
  );

  await field(page, 'E-mail').fill(email);
  await field(page, 'Mot de passe').fill('new-password-2');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/fr$/);
});

test('signing in returns to the page that asked for it, but never to another site', async ({
  page,
}) => {
  const email = unique();
  await createAccount(page, email);
  for (const [next, landing] of [
    ['/calendar', /\/en\/calendar$/],
    ['//example.com', /\/en$/],
  ] as const) {
    await accountMenu(page).click();
    await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
    await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
    await field(page, 'Email').fill(email);
    await field(page, 'Password').fill('saddle-up-42');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(landing);
  }
});
