import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { officialOnPhone, rideUnderWay, tunisClock } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );

test('an official corrects their own mistaken records at the gate, even with no signal', async ({
  page,
  browser,
}) => {
  const { official, gate, horse } = await officialOnPhone(page, browser, {
    phoneOptions: { serviceWorkers: 'block' },
  });
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');

  // The arrival was tapped late, the heart rate misread, and the pass given to the wrong horse.
  await official.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await gate.getByRole('button', { name: 'Correct: bib 21' }).click();
  const arrived = Math.floor((Date.now() - 5 * 60_000) / 1000) * 1000;
  await gate.getByRole('button', { name: 'Change time: Arrival, bib 21' }).click();
  await gate.getByLabel('New time: Arrival, bib 21').fill(tunisClock(arrived));
  await gate.getByRole('button', { name: 'Save the time: Arrival, bib 21' }).click();
  await gate.getByLabel('New heart rate: bib 21').fill('60');
  await gate.getByRole('button', { name: 'Save the heart rate: bib 21' }).click();
  await gate.getByRole('button', { name: 'Remove: Result, bib 21' }).click();

  const row = gate.getByRole('row', { name: /Chergui/ });
  await expect(row).toContainText(tunisClock(arrived));
  await expect(row).toContainText('60 bpm');
  await expect(row).toContainText('Not sent yet');
  await expect(gate.getByRole('button', { name: 'Pass: bib 21' })).toBeVisible();
  await expect(gate.getByRole('button', { name: 'Remove: Result, bib 21' })).toHaveCount(0);
  expect(await axe(official)).toEqual([]);

  // With signal again, the corrections are sent and the server agrees. A slow phone takes a
  // while to bring the reloaded page to life: until then, nothing may claim all was sent.
  await official.unrouteAll();
  const cdp = await official.context().newCDPSession(official);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  await official.reload();
  await expect(gate.getByRole('status')).toContainText('All records sent', { timeout: 30_000 });
  expect((await horse(21)).gates[0]).toMatchObject({
    arrival: new Date(arrived).toISOString(),
    heartRate: 60,
    result: null,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  // The corrected records are the ones to correct now.
  await gate.getByRole('button', { name: 'Correct: bib 21' }).click();
  await expect(gate.getByRole('group', { name: 'Your records: bib 21' })).toContainText('60 bpm');
  await expect(gate.getByRole('button', { name: 'Remove: Result, bib 21' })).toHaveCount(0);
});

test('an organiser corrects any gate record, and finds it in the live timing and the event’s history', async ({
  page,
  browser,
}) => {
  const { gate, horse, event } = await officialOnPhone(page, browser);
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');

  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page)
    .getByRole('link', { name: /^Gate records/ })
    .click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Gate records');
  const records = main(page).getByRole('table', { name: 'Gate records' });
  await expect(records.getByRole('row')).toHaveCount(5); // a header, then four records
  await main(page).getByRole('button', { name: 'Correct: Heart rate, bib 21' }).click();
  await main(page).getByLabel('Heart rate (bpm)').fill('60');
  await main(page).getByLabel('Why (optional)').fill('Misread the monitor');
  await main(page).getByRole('button', { name: 'Save the correction' }).click();

  const corrected = records.getByRole('row', { name: /56 bpm/ });
  await expect(corrected).toContainText('Corrected');
  await expect(corrected.getByRole('button')).toHaveCount(0);
  await expect(records.getByRole('row', { name: /60 bpm/ })).toContainText('Misread the monitor');
  expect((await horse(21)).gates[0]).toMatchObject({ heartRate: 60 });
  expect(await axe(page)).toEqual([]);

  await page.goto(`/en/organiser/events/${event.id}`);
  await main(page).getByRole('link', { name: 'Change history' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Change history');
  const history = main(page).getByRole('table', { name: 'Change history' });
  const correction = history.getByRole('row', { name: /Gate record corrected/ });
  await expect(correction).toContainText('Karim Organiser');
  await expect(correction).toContainText('Heart rate: 56 → 60');
  await expect(history.getByRole('row', { name: /Competition started/ })).toHaveCount(1);
  await expect(history.getByRole('row', { name: /Event created/ })).toHaveCount(1);
  expect(await axe(page)).toEqual([]);
});

test('an admin reopens a closed competition, and the organiser sees it live again', async ({
  page,
  browser,
}) => {
  const { event, competition, base } = await rideUnderWay(page);
  expect((await page.request.post(`${base}/close`)).ok()).toBe(true);

  const admin = await (await browser.newContext()).newPage();
  await signUpAs(admin.request, 'Amel Admin', 'fan,admin');
  await admin.goto('/en/admin');
  const closed = main(admin).getByRole('region', { name: 'Closed competitions' });
  const name = `${event.name.en} · ${competition.class}`;
  await closed.getByRole('button', { name: `Reopen: ${name}` }).click();
  await expect(closed).toContainText('Its results are withdrawn until it is closed again');
  await closed.getByRole('button', { name: 'Reopen the competition' }).click();
  await expect(closed.getByRole('status')).toContainText(name);
  await expect(closed.getByRole('status')).toContainText('is live again');
  await expect(closed.getByRole('button', { name: `Reopen: ${name}` })).toHaveCount(0);
  expect(await axe(admin)).toEqual([]);

  await page.goto(`/en/organiser/events/${event.id}`);
  await expect(
    main(page).getByRole('listitem').filter({ hasText: competition.class }),
  ).toContainText('Live');
  await main(page).getByRole('link', { name: 'Change history' }).click();
  await expect(main(page).getByRole('row', { name: /Competition reopened/ })).toContainText(
    'Amel Admin',
  );
});
