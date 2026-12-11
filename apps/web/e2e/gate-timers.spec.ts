import { expect, test, type Browser, type Page } from '@playwright/test';
import { officialOnPhone, tunisClock } from './support/ride';

const AMBER = 'rgb(226, 167, 46)';
const RED = 'rgb(240, 106, 94)';

/**
 * An official whose phone runs on a clock the test moves, and counts its vibrations. Their
 * syncs can be cut, so the official clock then runs from the phone alone, as with no signal.
 */
async function timedOfficial(page: Page, browser: Browser) {
  const o = await officialOnPhone(page, browser, {
    // Offline pages aren't needed here, and with no service worker, cutting syncs is reliable.
    phoneOptions: { serviceWorkers: 'block' },
    setUp: async (p) => {
      await p.clock.install();
      await p.addInitScript(() => {
        const w = window as unknown as { buzzes: unknown[] };
        w.buzzes = [];
        navigator.vibrate = (pattern) => (w.buzzes.push(pattern), true);
      });
    },
  });
  const cutSignal = () =>
    o.official.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  const buzzes = () =>
    o.official.evaluate(() => (window as unknown as { buzzes: unknown[] }).buzzes.length);
  return { ...o, cutSignal, buzzes };
}

test('from arrival, the presentation countdown turns amber in its last two minutes and red when overdue, with a buzz each time', async ({
  page,
  browser,
}) => {
  const { official, gate, cutSignal, buzzes } = await timedOfficial(page, browser);
  const arrived = Date.now();
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');
  // From here the phone has no signal: the countdown runs on the corrected official clock.
  await cutSignal();

  const timer = gate.getByRole('timer', { name: 'Presentation: bib 21' });
  await expect(timer).toContainText(`Present by ${tunisClock(arrived + 15 * 60_000, false)}`);
  await expect(timer).toContainText(/1[45]:\d\d left/);
  await expect(timer).not.toHaveCSS('color', AMBER);

  await official.clock.fastForward('13:30');
  await expect(timer).toContainText(/1:[0-3]\d left/);
  await expect(timer).toHaveCSS('color', AMBER);
  await expect.poll(buzzes).toBe(1);

  await official.clock.fastForward('02:00');
  await expect(timer).toContainText(/Overdue by 0:[0-3]\d/);
  await expect(timer).toHaveCSS('color', RED);
  await expect.poll(buzzes).toBe(2);
});

test('after a pass, the rest counts down to the time the horse can leave; leaving earlier is a false start', async ({
  page,
  browser,
}) => {
  const { official, gate, cutSignal } = await timedOfficial(page, browser);
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 21').fill('56');
  const presented = Date.now();
  await gate.getByRole('button', { name: 'Presented: bib 21' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 21' }).click();
  await expect(gate.getByRole('status')).toContainText('All records sent');
  await cutSignal();

  // The ride's first loop has a 40-minute rest, from the presentation.
  const timer = gate.getByRole('timer', { name: 'Rest: bib 21' });
  const outAt = tunisClock(presented + 40 * 60_000, false);
  await expect(timer).toContainText(`Can leave at ${outAt}`);
  await expect(timer).toContainText(/(39|40):\d\d left/);

  await gate.getByRole('button', { name: 'Departed: bib 21' }).click();
  await expect(gate.getByRole('alert')).toContainText(`False start: out at ${outAt}`);
  await expect(gate.getByRole('row', { name: /Chergui/ })).not.toContainText('Not sent yet');

  await official.clock.fastForward('40:05');
  await expect(timer).toContainText('Can leave now');
  await gate.getByRole('button', { name: 'Departed: bib 21' }).click();
  await expect(gate.getByRole('alert')).toHaveCount(0);
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toHaveCount(0);
});

test('a slow recovery is re-inspected before the horse may leave; out at re-inspection puts it out', async ({
  page,
  browser,
}) => {
  const { official, gate, horse, cutSignal } = await timedOfficial(page, browser);
  // With no signal, the phone itself knows the recovery was slow.
  await cutSignal();
  // Both arrived 12 minutes ago (typed in), and are presented now: recovery over ten minutes.
  const arrived = tunisClock(Date.now() - 12 * 60_000);
  for (const bib of [21, 22]) {
    await gate.getByRole('button', { name: `Type the time: bib ${bib}` }).click();
    await gate.getByLabel(`Time, typed by hand: bib ${bib}`).fill(arrived);
    await gate.getByRole('button', { name: `Arrived: bib ${bib}` }).click();
    await gate.getByLabel(`Heart rate (bpm): bib ${bib}`).fill('56');
    await gate.getByRole('button', { name: `Presented: bib ${bib}` }).click();
    await gate.getByRole('button', { name: `Pass: bib ${bib}` }).click();
  }

  const chergui = gate.getByRole('row', { name: /Chergui/ });
  await expect(chergui).toContainText('Re-inspection before leaving');
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toHaveCount(0);
  await gate.getByRole('button', { name: 'Re-inspection passed: bib 21' }).click();
  await expect(gate.getByRole('button', { name: 'Departed: bib 21' })).toBeVisible();

  await gate.getByLabel('Reason: bib 22').selectOption('FTQ_GA');
  await gate.getByRole('button', { name: 'Out at re-inspection: bib 22' }).click();
  const ghibli = gate.getByRole('row', { name: /Ghibli/ });
  await expect(ghibli).toContainText('Out · Irregular gait (FTQ-GA)');
  await expect(gate.getByRole('button', { name: 'Departed: bib 22' })).toHaveCount(0);

  // The signal returns: the next sync, within 15 seconds, sends it all.
  await official.unroute('**/*');
  await official.clock.fastForward('00:16');
  await expect(gate.getByRole('status')).toContainText('All records sent');
  expect(await horse(21)).toMatchObject({ gates: [{ reinspected: 'PASS' }] });
  // Out at the re-inspection, after passing the inspection itself.
  expect(await horse(22)).toMatchObject({
    state: 'OUT',
    reason: 'FTQ_GA',
    gates: [{ result: 'PASS', reinspected: 'OUT' }],
  });
});

test('the gate overview lists the horses by their nearest deadline', async ({ page, browser }) => {
  const { gate } = await timedOfficial(page, browser);
  const order = () => gate.locator('tbody').getByRole('row');
  await expect(order()).toHaveText([/Chergui/, /Ghibli/]);

  // Ghibli arrived five minutes before Chergui: its presentation is due first.
  await gate.getByRole('button', { name: 'Arrived: bib 21' }).click();
  await gate.getByRole('button', { name: 'Type the time: bib 22' }).click();
  await gate.getByLabel('Time, typed by hand: bib 22').fill(tunisClock(Date.now() - 5 * 60_000));
  await gate.getByRole('button', { name: 'Arrived: bib 22' }).click();
  await expect(order()).toHaveText([/Ghibli/, /Chergui/]);

  // Once Ghibli passes, its next deadline is the end of its 40-minute rest.
  await gate.getByLabel('Heart rate (bpm): bib 22').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 22' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 22' }).click();
  await expect(order()).toHaveText([/Chergui/, /Ghibli/]);
});
