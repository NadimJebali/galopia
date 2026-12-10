import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { db } from './support/db';
import { API, officialAtGate, rideUnderWay } from './support/ride';

const main = (page: Page) => page.getByRole('main');
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`,
  );
/** The ride started five hours ago; `after(n)` is n minutes after its start. */
const start = new Date(Date.now() - 5 * 3_600_000);
const after = (n: number) => new Date(start.getTime() + n * 60_000).toISOString();

test('the organiser starts and closes a ride, and its final results are published', async ({
  page,
  browser,
}) => {
  const { event, competition, course, entries, number, finishNumber } = await rideUnderWay(page, {
    start: false,
  });
  const day = main(page).getByRole('region', { name: 'On the day' });
  const ride = day.getByRole('listitem').filter({ hasText: 'CEI 1*' });

  // Start the ride from the event's page.
  await page.goto(`/en/organiser/events/${event.id}`);
  await expect(ride).toContainText('Scheduled');
  await ride.getByRole('button', { name: 'Start' }).click();
  await expect(ride).toContainText('Live');
  await expect(await axe(page)).toEqual([]);
  // It started five hours ago, for the times below.
  await db.query('UPDATE "Competition" SET "startedAt" = $2 WHERE id = $1', [
    competition.id,
    start,
  ]);

  // The officials record the ride: Chergui finishes; Ghibli leaves the vet gate and is still out
  // on the course when the organiser closes.
  const vetGate = await (await browser.newContext()).newPage();
  await officialAtGate(vetGate, number);
  const finish = await (await browser.newContext()).newPage();
  await officialAtGate(finish, finishNumber, 'Finish · 80 km');
  const record = async (official: Page, gateId: string, records: object[]) => {
    const res = await official.request.post(
      `${API}/official/competitions/${competition.id}/gates/${gateId}/records`,
      {
        data: {
          records: records.map((r) => ({
            id: crypto.randomUUID(),
            clockOffsetMs: 0,
            handTyped: false,
            ...r,
          })),
        },
      },
    );
    expect(res.status()).toBe(200);
  };
  const at = (horse: string, kind: string, minutes: number, extra: object = {}) => ({
    entryId: entries[horse]!.id,
    kind,
    officialTime: after(minutes),
    deviceTime: after(minutes),
    ...extra,
  });
  const presented = (horse: string, minutes: number, heartRate: number) => [
    at(horse, 'PRESENTATION', minutes),
    at(horse, 'HEART_RATE', minutes, { heartRate }),
    at(horse, 'RESULT', minutes, { result: 'PASS' }),
  ];
  await record(vetGate, course.gates[0].id, [
    at('Chergui', 'ARRIVAL', 120),
    ...presented('Chergui', 125, 55),
    at('Chergui', 'DEPARTURE', 165),
    at('Ghibli', 'ARRIVAL', 130),
    ...presented('Ghibli', 134, 60),
    at('Ghibli', 'DEPARTURE', 174),
  ]);
  await record(finish, course.gates[1].id, [
    at('Chergui', 'ARRIVAL', 285),
    ...presented('Chergui', 290, 58),
  ]);

  // Closing asks first, then freezes the results.
  await page.reload();
  await ride.getByRole('button', { name: 'Close' }).click();
  await expect(ride).toContainText('publishes the final results');
  await ride.getByRole('button', { name: 'Close and publish the results' }).click();
  await expect(ride).toContainText('Closed');
  await expect(ride.getByRole('button')).toHaveCount(0);

  // The live tab shows the final results.
  await page.goto(`/en/events/${event.slug}?tab=live`);
  await expect(main(page)).toContainText('Final results');
  const rows = main(page).getByRole('table').getByRole('row');
  await expect(rows.nth(1)).toContainText('Chergui');
  await expect(rows.nth(1)).toContainText('4:05:00'); // 4:45 since the start, less 40 minutes' rest
  await expect(rows.nth(2)).toContainText('Ghibli');
  await expect(rows.nth(2)).toContainText('Did not complete');

  // Selecting a horse opens its gates, with heart-rate and speed charts.
  await main(page).getByRole('link', { name: 'Chergui', exact: true }).click();
  const panel = main(page).getByRole('region', { name: 'Chergui' });
  await expect(panel).toContainText('Sami Douzi');
  await expect(panel.getByRole('row', { name: /VG1/ })).toContainText('55');
  await expect(panel.getByRole('row', { name: /Finish/ })).toContainText('58');
  await expect(panel.getByRole('img', { name: /Heart rate at each vet gate/ })).toBeVisible();
  await expect(panel.getByRole('img', { name: /Speed on each loop/ })).toBeVisible();
  await expect(await axe(page)).toEqual([]);

  // The horse's page lists the result.
  await page.goto(`/en/horses/${entries.Chergui!.horse.id}`);
  const history = main(page).getByRole('row').filter({ hasText: event.name.en });
  await expect(history).toContainText('1st');
  await expect(history).toContainText('4:05:00');

  // The calendar's results name the winner (the ride is moved to today: it was planned ahead).
  await db.query('UPDATE "Event" SET "startsAt" = $2, "endsAt" = NULL WHERE id = $1', [
    event.id,
    start,
  ]);
  await page.goto('/en/calendar?tab=results');
  await expect(main(page).getByRole('article').filter({ hasText: event.name.en })).toContainText(
    'Chergui',
  );
});
