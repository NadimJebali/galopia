import { expect, test, type Page } from '@playwright/test';
import { freshNumber, latestCodeFor } from './support/texts';

const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const main = (page: Page) => page.getByRole('main');
const accountMenu = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /Account menu/ });
const otherCode = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

test('a visitor joins with a mobile number and the texted code, correcting a typo as they type', async ({
  page,
}) => {
  const number = freshNumber();
  await page.goto('/en/sign-up');
  await main(page).getByRole('tab', { name: 'With phone' }).click();
  await field(page, 'Full name').fill('Youssef Trabelsi');
  await field(page, 'Mobile number').fill(number.spaced);
  await main(page).getByRole('button', { name: 'Send code' }).click();

  await expect(main(page)).toContainText(`We texted a 6-digit code to +216 ${number.spaced}.`);
  const code = await latestCodeFor(number.e164);
  const boxes = field(page, 'Six-digit code');
  await boxes.pressSequentially(`${code.slice(0, 3)}7`);
  await boxes.press('Backspace');
  await boxes.pressSequentially(code.slice(3));

  await expect(page).toHaveURL(/\/en$/);
  await accountMenu(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toContainText('Youssef Trabelsi');
  await expect(menu).toContainText(`+216 ${number.spaced}`);
});

test('a wrong code says so and offers a new one, which can be pasted in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const number = freshNumber();
  await page.goto('/en/sign-in');
  await main(page).getByRole('tab', { name: 'With phone' }).click();
  await field(page, 'Mobile number').fill(number.digits);
  await main(page).getByRole('button', { name: 'Send code' }).click();
  await expect(main(page)).toContainText('We texted a 6-digit code');

  await field(page, 'Six-digit code').pressSequentially(
    otherCode(await latestCodeFor(number.e164)),
  );
  await expect(main(page).getByRole('alert')).toHaveText(
    'That code isn’t right. Check it, or send a new one.',
  );

  const first = await latestCodeFor(number.e164);
  await main(page).getByRole('button', { name: 'Send a new code' }).click();
  await expect(main(page).getByRole('status')).toHaveText('We sent a new code.');
  await expect.poll(() => latestCodeFor(number.e164)).not.toBe(first);

  await page.evaluate(
    (code) => navigator.clipboard.writeText(code),
    await latestCodeFor(number.e164),
  );
  await field(page, 'Six-digit code').fill('');
  await field(page, 'Six-digit code').press('ControlOrMeta+V');
  await expect(page).toHaveURL(/\/en$/);
  // No name was given, so the account goes by its number.
  await expect(accountMenu(page)).toHaveAccessibleName(`Account menu: +216 ${number.spaced}`);
});

test('only Tunisian mobile numbers are accepted, in every language', async ({ page }) => {
  await page.goto('/en/sign-in');
  await main(page).getByRole('tab', { name: 'With phone' }).click();
  await field(page, 'Mobile number').fill('9876543');
  await main(page).getByRole('button', { name: 'Send code' }).click();
  await expect(main(page).getByRole('alert')).toHaveText(
    'Enter the 8 digits after +216, like 98 765 432.',
  );

  await page.goto('/fr/sign-in');
  await main(page).getByRole('tab', { name: 'Par téléphone' }).click();
  await field(page, 'Numéro de mobile').fill('98 765 43 21');
  await main(page).getByRole('button', { name: 'Envoyer le code' }).click();
  await expect(main(page).getByRole('alert')).toHaveText(
    'Saisissez les 8 chiffres après +216, par exemple 98 765 432.',
  );
});

test('the per-address limit counts the address that reached the site, not one the browser claims', async ({
  request,
}) => {
  // Behind a proxy, the last X-Forwarded-For entry is the one the proxy saw; earlier ones are the
  // browser's own claims, which change freely here.
  const send = (claimed: string) =>
    request.post('/api/auth/phone-number/send-otp', {
      headers: { 'X-Forwarded-For': `${claimed}, 198.51.100.77` },
      data: { phoneNumber: freshNumber().e164 },
    });
  for (let i = 1; i <= 10; i++) expect((await send(`203.0.113.${i}`)).status()).toBe(200);
  const refused = await send('203.0.113.99');
  expect(refused.status()).toBe(429);
  expect((await refused.json()).code).toBe('TOO_MANY_CODES');
});

test('in Arabic the sign-in choices read right to left, and the number left to right', async ({
  page,
}) => {
  await page.goto('/ar/sign-in');
  const tabs = page.getByRole('main').getByRole('tab');
  await expect(tabs).toHaveText(['بالبريد الإلكتروني', 'بالهاتف']);
  const [email, phone] = await Promise.all([tabs.nth(0).boundingBox(), tabs.nth(1).boundingBox()]);
  expect(email!.x).toBeGreaterThan(phone!.x); // the first choice sits on the right

  await tabs.nth(1).click();
  await page
    .getByLabel('رقم الجوّال', { exact: true })
    .filter({ visible: true })
    .fill(freshNumber().digits);
  await page.getByRole('main').getByRole('button', { name: 'إرسال الرمز' }).click();
  const sentence = page.getByRole('main').getByText('أرسلنا رمزًا من 6 أرقام إلى');
  await expect(sentence).toHaveCSS('direction', 'rtl');
  await expect(sentence.locator('bdi')).toHaveText(/^\+216 \d{2} \d{3} \d{3}$/);
  await expect(sentence.locator('bdi')).toHaveCSS('direction', 'ltr');
});
