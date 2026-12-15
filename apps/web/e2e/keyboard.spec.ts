import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { jumpingClass } from './support/jumping';
import { officialAtGate, officialOnPhone, rideUnderWay } from './support/ride';
import { sampleHorse } from './support/samples';

test('the first Tab offers to skip to the content, which then takes the focus', async ({
  page,
}) => {
  for (const [path, name] of [
    ['/en/calendar', 'Skip to content'],
    ['/fr/horses', 'Aller au contenu'],
    ['/ar', 'انتقل إلى المحتوى'],
  ]) {
    await page.goto(path);
    // The content itself, not the loading line that comes first.
    await page.getByRole('main').getByRole('heading').first().waitFor();
    const skip = page.getByRole('link', { name });
    // Out of sight until it has the focus.
    expect((await skip.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    expect((await skip.boundingBox())?.width).toBeGreaterThan(40);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    // The next Tab goes on inside the content, past the header.
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
  }
});

/**
 * Tabs through a page and lists every stop that looks the same with and without the focus: an
 * outline or border actually drawn, a ring (box-shadow), colours, underline and an SVG's stroke,
 * on the element, its children and its nearest ancestors.
 */
async function focusUnseen(page: Page, stops = 120) {
  await page.addStyleTag({
    content:
      '*, *::before, *::after { transition: none !important; }' +
      (process.env.NO_FOCUS_STYLES
        ? ' *:focus, *:focus-visible { outline: none !important; box-shadow: none !important; }'
        : ''),
  });
  await page.locator('body').focus();
  const unseen: string[] = [];
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body || el.dataset.tabbed) return null;
      el.dataset.tabbed = 'yes';
      const look = () =>
        // Its children, and three ancestors: a field's ring is often drawn on its wrapper.
        [
          el.parentElement?.parentElement?.parentElement,
          el.parentElement?.parentElement,
          el.parentElement,
          el,
          ...el.querySelectorAll('*'),
        ]
          .filter((part): part is Element => !!part)
          .slice(0, 33)
          .map((part) => {
            const s = getComputedStyle(part);
            const outline =
              s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0
                ? 'none'
                : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`;
            const border =
              parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth)
                ? `${s.borderWidth} ${s.borderColor}`
                : 'none';
            return [outline, border, s.boxShadow, s.backgroundColor, s.color]
              .concat([s.textDecorationLine, s.stroke])
              .join('|');
          })
          .join(';');
      const focused = look();
      el.blur();
      const blurred = look();
      el.focus();
      const name =
        el.getAttribute('aria-label') ||
        el.textContent?.trim().slice(0, 40) ||
        el.outerHTML.slice(0, 60);
      return { name: `${el.tagName.toLowerCase()} "${name}"`, seen: focused !== blurred };
    });
    if (!stop) break;
    if (!stop.seen) unseen.push(stop.name);
  }
  return unseen;
}

test('everything the Tab key reaches shows that it has the focus', async ({ page }) => {
  const unseen: string[] = [];
  for (const path of [
    '/en',
    '/en/calendar',
    '/en/events/tozeur?tab=live',
    `/en/horses/${sampleHorse('rih')}`,
    '/en/riders',
    '/en/sign-in',
    '/ar/calendar',
    '/fr/events/hammamet?tab=results',
    '/en/events/carthage?tab=card',
  ]) {
    await page.goto(path);
    await page.getByRole('main').getByRole('heading').first().waitFor();
    unseen.push(...(await focusUnseen(page)).map((name) => `${path} ${name}`));
  }
  expect(unseen).toEqual([]);
});

test('signed in too: My Galopia, an organiser’s pages and an official’s gate', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const { event, competition, number } = await rideUnderWay(page);
  const unseen: string[] = [];
  const base = `/en/organiser/events/${event.id}`;
  for (const path of [
    '/en/account',
    '/en/organiser',
    base,
    `${base}/history`,
    `${base}/competitions/${competition.id}/entries`,
    `${base}/competitions/${competition.id}/course`,
    `${base}/competitions/${competition.id}/officials`,
    `${base}/competitions/${competition.id}/records`,
  ]) {
    await page.goto(path);
    await page.getByRole('main').getByRole('heading').first().waitFor();
    unseen.push(...(await focusUnseen(page)).map((name) => `${path} ${name}`));
  }
  const official = await (await browser.newContext()).newPage();
  await officialAtGate(official, number);
  unseen.push(...(await focusUnseen(official)).map((name) => `gate ${name}`));
  expect(unseen).toEqual([]);
});

test('a confirmation takes the focus on its warning, and Cancel gives it back to its button', async ({
  page,
  browser,
}) => {
  const { event, competition, base } = await rideUnderWay(page);
  await page.goto(`/en/organiser/events/${event.id}`);
  const ride = page
    .getByRole('main')
    .getByRole('region', { name: 'On the day' })
    .getByRole('listitem')
    .filter({ hasText: 'CEI 1*' });
  const warning = ride.getByText(/^Closing stops timing/);
  // The button works once the page's script has loaded; press until it has, but never again
  // once the warning shows (the button is gone by then).
  await expect(async () => {
    if (!(await warning.isVisible())) {
      await ride.getByRole('button', { name: 'Close', exact: true }).focus();
      await page.keyboard.press('Enter');
    }
    await expect(warning).toBeFocused({ timeout: 1_000 });
  }).toPass();
  await page.keyboard.press('Tab');
  await expect(ride.getByRole('button', { name: 'Close and publish the results' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(ride.getByRole('button', { name: 'Close', exact: true })).toBeFocused();

  // An admin reopening a closed competition.
  expect((await page.request.post(`${base}/close`)).ok()).toBe(true);
  const admin = await (await browser.newContext()).newPage();
  await signUpAs(admin.request, 'Amel Admin', 'fan,admin');
  await admin.goto('/en/admin');
  const reopen = admin.getByRole('button', {
    name: `Reopen: ${event.name.en} · ${competition.class}`,
  });
  const withdrawn = admin.getByText(/^Its results are withdrawn/);
  await expect(async () => {
    if (!(await withdrawn.isVisible())) {
      await reopen.focus();
      await admin.keyboard.press('Enter');
    }
    await expect(withdrawn).toBeFocused({ timeout: 1_000 });
  }).toPass();
  await admin.keyboard.press('Tab');
  await expect(admin.getByRole('button', { name: 'Reopen the competition' })).toBeFocused();
  await admin.keyboard.press('Tab');
  await admin.keyboard.press('Enter');
  await expect(reopen).toBeFocused();
});

test('an editor opened from a button takes the focus, and gives it back when cancelled', async ({
  page,
  browser,
}) => {
  // A gate record's correction, on the organiser's records page.
  const { gate, event } = await officialOnPhone(page, browser);
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');
  await page.goto(`/en/organiser/events/${event.id}`);
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Gate records/ })
    .click();
  const correct = page.getByRole('button', { name: 'Correct: Heart rate, bib 21' });
  await correct.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Correct: Heart rate, bib 21' })).toBeFocused();
  await page.getByRole('main').getByRole('button', { name: 'Cancel' }).focus();
  await page.keyboard.press('Enter');
  await expect(correct).toBeFocused();

  // A show-jumping round, entered by the organiser.
  const jumping = await (await browser.newContext()).newPage();
  const c = await jumpingClass(jumping);
  await jumping.goto(`/en/organiser/events/${c.event.id}/competitions/${c.competition.id}/jumping`);
  const round = jumping.getByRole('button', { name: 'Round 1: Ramla' });
  await round.focus();
  await jumping.keyboard.press('Enter');
  const form = jumping.getByRole('form', { name: 'Round 1, Ramla' });
  await expect(form.getByRole('heading')).toBeFocused();
  await form.getByRole('button', { name: 'Cancel' }).focus();
  await jumping.keyboard.press('Enter');
  await expect(form).toHaveCount(0);
  await expect(round).toBeFocused();
});

test('the header works from the keyboard: the account menu, the theme and the language', async ({
  page,
}) => {
  await signUpAs(page.request, 'Mona Fan');
  await page.goto('/en/calendar');
  const header = page.getByRole('banner');
  const menuButton = header.getByRole('button', { name: 'Account menu: Mona Fan' });
  await menuButton.focus();
  // The menu is a list of links that the button shows: Tab goes through them, Escape closes it.
  await page.keyboard.press('Enter');
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
  const menu = header.getByRole('group', { name: 'Mona Fan' });
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link', { name: 'My Galopia' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('button', { name: 'Sign out' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(menuButton).toBeFocused();
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

  // Tabbing past the end closes it too.
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(menu).toBeHidden();

  const theme = header.getByRole('button', { name: /^Switch to (light|dark) mode$/ });
  const before = await theme.getAttribute('aria-label');
  await theme.focus();
  await page.keyboard.press('Space');
  await expect(theme).not.toHaveAttribute('aria-label', before!);
  await expect(theme).toBeFocused();

  await header.getByRole('link', { name: /Français/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fr\/calendar$/);
});

test('filters and the Follow button work from the keyboard', async ({ page }) => {
  // The calendar's governorate list, a native drop-down.
  await page.goto('/en/calendar');
  const governorate = page.getByRole('combobox', { name: 'Governorate' });
  await expect(async () => {
    await governorate.focus();
    await governorate.selectOption({ label: 'Manouba' }); // the keys a drop-down takes, per browser
    await expect(page).toHaveURL(/governorate=manouba/, { timeout: 1_000 });
  }).toPass();
  // A discipline, by its link.
  await page.goto('/en/calendar');
  await page
    .getByRole('complementary', { name: 'Filters' })
    .getByRole('link', { name: 'Show jumping' })
    .focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/discipline=show-jumping/);

  // Coming up on the home page: toggle buttons.
  await page.goto('/en');
  const comingUp = page.getByRole('group', { name: 'Discipline' });
  const racing = comingUp.getByRole('button', { name: /Racing/ });
  await racing.focus();
  await page.keyboard.press('Space');
  await expect(racing).toHaveAttribute('aria-pressed', 'true');

  // Following a horse.
  await signUpAs(page.request, 'Sami Fan');
  await page.goto(`/en/horses/${sampleHorse('rih')}`);
  const follow = page.getByRole('main').getByRole('button', { name: /^Follow/ });
  await follow.focus();
  await page.keyboard.press('Enter');
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
  // Still on the button once saved, so a second press unfollows.
  await expect(follow).toBeFocused();
  await expect(follow).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Space');
  await expect(follow).toHaveAttribute('aria-pressed', 'false');
});

test('an official records a horse at the gate from the keyboard alone', async ({
  page,
  browser,
}) => {
  const { gate } = await officialOnPhone(page, browser);
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).focus();
  await gate.page().keyboard.press('Enter');
  const heartRate = gate.getByLabel('Heart rate (bpm): bib 21');
  await heartRate.focus();
  await gate.page().keyboard.type('56');
  await gate.page().keyboard.press('Tab');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).focus();
  await gate.page().keyboard.press('Enter');
  await gate.getByRole('button', { name: 'Pass: bib 21' }).focus();
  await gate.page().keyboard.press('Space');
  await expect(gate.getByRole('status')).toContainText('All records sent');
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toBeVisible();
});

test('switches and role buttons keep the focus while they save', async ({ page, playwright }) => {
  await signUpAs(page.request, 'Lina Fan');
  await page.goto('/en/account');
  const gates = page
    .getByRole('group', { name: 'Notifications' })
    .getByRole('switch', { name: 'A horse passes a vet gate' });
  // The switch works once the page's script has loaded; retry until it has.
  await expect(async () => {
    await gates.focus();
    await page.keyboard.press('Space');
    await expect(gates).not.toBeChecked({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Saved');
  await expect(gates).toBeFocused();
  // A press while it saves is ignored; it is ready again once saved.
  await expect(gates).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Space');
  await expect(gates).toBeChecked();

  // An admin making someone an organiser, and taking it back.
  const elsewhere = await playwright.request.newContext({ baseURL: 'http://localhost:3100' });
  const olfa = await signUpAs(elsewhere, 'Olfa Hammami');
  const admin = await page.context().browser()!.newPage();
  await signUpAs(admin.request, 'Amira Admin', 'fan,admin');
  await admin.goto('/en/admin');
  await admin.getByLabel('Find an account', { exact: true }).fill(olfa.email);
  await admin.keyboard.press('Enter');
  const row = admin.getByRole('main').getByRole('listitem').filter({ hasText: 'Olfa Hammami' });
  await row.getByRole('button', { name: 'Make organiser' }).focus();
  await admin.keyboard.press('Enter');
  const remove = row.getByRole('button', { name: 'Remove organiser' });
  await expect(remove).toBeFocused();
  await admin.keyboard.press('Enter');
  await expect(row.getByRole('button', { name: 'Make organiser' })).toBeFocused();
});
