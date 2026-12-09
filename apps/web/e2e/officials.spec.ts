import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { API_PORT } from './support/env';
import { freshNumber, latestCodeFor } from './support/texts';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const API = `http://localhost:${API_PORT}`;

/**
 * An organiser's 80 km ride with a checkpoint at 20 km, a vet gate at 40 km and the finish,
 * and one entry, made through the API; the organiser's page is left on the officials page.
 */
async function officialsPage(page: Page) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = `Douz Ride ${Date.now()}`;
  const res = await page.request.post(`${API}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'رحلة دوز' },
      venue: { en: 'Douz', fr: 'Douz', ar: 'دوز' },
      governorate: 'kebili',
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
  const competition = `${API}/organiser/events/${event.id}/competitions/${event.competitions[0].id}`;
  const course = await page.request.put(`${competition}/course`, {
    data: {
      loops: [
        { distanceKm: 40, restMinutes: 40 },
        { distanceKm: 40, restMinutes: 0 },
      ],
      checkpoints: [{ distanceKm: 20 }],
      rules: { heartRateLimit: 64, presentationMinutes: 15 },
    },
  });
  expect(course.status()).toBe(200);
  const entry = await page.request.post(`${competition}/entries`, {
    data: {
      bib: 21,
      rider: { name: 'Sami Douzi' },
      horse: { name: 'Chergui' },
      club: null,
    },
  });
  expect(entry.status()).toBe(201);
  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page).getByRole('link', { name: 'Officials' }).click();
  await expect(main(page).getByRole('heading', { level: 1, name: 'Officials' })).toBeVisible();
  return { event, name };
}

test('an organiser invites an official, who signs in with their number and accepts', async ({
  page,
  browser,
}) => {
  const { name } = await officialsPage(page);
  await expect(main(page)).toContainText('0 of 3 gates covered');
  const vetGate = main(page).getByRole('region', { name: 'Vet gate · 40 km' });
  await expect(vetGate).toContainText('No official yet');

  const number = freshNumber();
  const form = main(page).getByRole('form', { name: 'Invite an official' });
  await form.getByLabel('Mobile number').fill('12 34');
  await form.getByLabel('Gate').selectOption({ label: 'Vet gate · 40 km' });
  await form.getByRole('button', { name: 'Send invitation' }).click();
  await expect(form.getByRole('alert')).toContainText('Enter a Tunisian mobile number');
  await form.getByLabel('Mobile number').fill(number.spaced);
  await form.getByRole('button', { name: 'Send invitation' }).click();
  await expect(form.getByRole('status')).toHaveText(`Invitation sent to +216 ${number.spaced}.`);
  await expect(vetGate).toContainText(`+216 ${number.spaced}`);
  await expect(vetGate).toContainText('Invited');
  await expect(main(page)).toContainText('0 of 3 gates covered');
  await expect(await axe(page)).toEqual([]);

  // The official follows the link in the text message.
  const official = await (await browser.newContext()).newPage();
  await official.goto('/en/officials');
  await expect(official).toHaveURL(/\/en\/sign-in\?/);
  await main(official).getByLabel('Mobile number').filter({ visible: true }).fill(number.spaced);
  await main(official).getByRole('button', { name: 'Send code' }).click();
  await expect(main(official)).toContainText(`We texted a 6-digit code to +216 ${number.spaced}.`);
  await main(official)
    .getByLabel('Six-digit code')
    .filter({ visible: true })
    .pressSequentially(await latestCodeFor(number.e164));
  await expect(official).toHaveURL(/\/en\/officials$/);
  const invitation = main(official).getByRole('article', { name: name });
  await expect(invitation).toContainText('CEI 1* · Vet gate · 40 km');
  await expect(await axe(official)).toEqual([]);
  await invitation.getByRole('button', { name: 'Accept' }).click();
  await invitation.getByRole('link', { name: 'Open the gate' }).click();
  await expect(main(official).getByRole('heading', { level: 1 })).toHaveText('Vet gate · 40 km');
  const expected = main(official).getByRole('table', { name: 'Horses expected' });
  await expect(expected.getByRole('row').nth(1)).toContainText('21');
  await expect(expected.getByRole('row').nth(1)).toContainText('Sami Douzi');
  await expect(expected.getByRole('row').nth(1)).toContainText('Chergui');
  await expect(await axe(official)).toEqual([]);

  await page.reload();
  await expect(main(page)).toContainText('1 of 3 gates covered');
  await expect(vetGate).toContainText('Accepted');
  await expect(main(page).getByRole('region', { name: 'Finish · 80 km' })).toContainText(
    'No official yet',
  );

  // Removing the official closes the gate to them.
  await vetGate.getByRole('button', { name: `Remove +216 ${number.spaced}` }).click();
  await expect(vetGate).toContainText('No official yet');
  await official.reload();
  await expect(main(official)).toContainText('not assigned to this gate');
  await official.goto('/en/officials');
  await expect(main(official)).toContainText('No invitations');
});

test('a second invitation for the same number in a competition is refused', async ({ page }) => {
  await officialsPage(page);
  const number = freshNumber();
  const form = main(page).getByRole('form', { name: 'Invite an official' });
  for (const gate of ['Checkpoint · 20 km', 'Finish · 80 km']) {
    await form.getByLabel('Mobile number').fill(number.spaced);
    await form.getByLabel('Gate').selectOption({ label: gate });
    await form.getByRole('button', { name: 'Send invitation' }).click();
    await expect(form.getByRole('status').or(form.getByRole('alert'))).toBeVisible();
  }
  await expect(form.getByRole('alert')).toContainText('already invited');
  await expect(main(page).getByRole('region', { name: 'Finish · 80 km' })).toContainText(
    'No official yet',
  );
});
