import { expect, test, type Page } from '@playwright/test';
import { signUpAs } from './support/accounts';
import { db } from './support/db';
import { officialAtGate } from './support/ride';
import { freshNumber } from './support/texts';

const main = (page: Page) => page.getByRole('main');
const field = (scope: ReturnType<typeof main>, label: string) =>
  scope.getByLabel(label, { exact: true }).filter({ visible: true });
/** Tunisia's date today. */
const today = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

/*
 * A whole event day, as the federation demo will run it: set up by an organiser, recorded by
 * officials (one of them with no signal), watched live by a fan, and closed with its results.
 * It runs after the other tests (playwright.config.ts), since its ride leads the home page.
 */
test('an event day, from setting it up to its results', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const tag = Date.now().toString(36).slice(-4).toUpperCase();
  const name = `Gafsa Oasis Endurance ${tag}`;
  const horse = `Nour ${tag}`;

  // The organiser sets the event up: the event, its entry list, the course and the officials.
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  await page.goto('/en');
  await page
    .getByRole('banner')
    .getByRole('button', { name: /Account menu/ })
    .click();
  await page.getByRole('banner').getByRole('link', { name: 'Organiser area' }).click();
  await main(page).getByRole('link', { name: 'New event' }).click();
  await field(main(page), 'Name in English').fill(name);
  await field(main(page), 'Name in French').fill(`Endurance de l’oasis de Gafsa ${tag}`);
  await field(main(page), 'Name in Arabic').fill(`تحمّل واحة قفصة ${tag}`);
  await field(main(page), 'Venue in English').fill('Gafsa oasis course');
  await field(main(page), 'Venue in French').fill('Parcours de l’oasis de Gafsa');
  await field(main(page), 'Venue in Arabic').fill('مسلك واحة قفصة');
  await field(main(page), 'Governorate').selectOption({ label: 'Gafsa' });
  await field(main(page), 'First day').fill(today());
  await field(main(page), 'Last day').fill(today());
  const ride = main(page).getByRole('group', { name: 'Competition 1' });
  await ride.getByLabel('Discipline').selectOption({ label: 'Endurance' });
  await ride.getByLabel('Class').fill('CEI 1*');
  await ride.getByLabel('Distance (km)').fill('40');
  await ride.getByLabel('Starts').fill(`${today()}T05:00`);
  await main(page).getByRole('button', { name: 'Create event' }).click();
  await expect(page).toHaveURL(/\/en\/organiser$/);
  const publicPage = await main(page)
    .getByRole('link', { name: `View page ${name}` })
    .getAttribute('href');
  await main(page)
    .getByRole('link', { name: `Edit ${name}` })
    .click();
  await expect(page).toHaveURL(/\/en\/organiser\/events\/[\w-]+$/);
  const eventPage = page.url();

  await main(page).getByRole('link', { name: 'Entries' }).click();
  await field(main(page), 'Entry list (CSV)').setInputFiles({
    name: 'entries.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      [
        'bib;rider;horse;club',
        `31;Hela Ayari;${horse};Écurie de Gafsa`,
        `32;Omar Sassi;Sirocco ${tag};Écurie de Gafsa`,
        `33;Ines Gharbi;Jasmin ${tag};Haras de Metlaoui`,
      ].join('\n') + '\n',
    ),
  });
  await main(page).getByRole('button', { name: 'Check the file' }).click();
  await main(page).getByRole('button', { name: 'Import 3 entries' }).click();
  await expect(main(page).getByRole('table', { name: 'Entries' }).getByRole('row')).toHaveCount(4);

  await page.goto(eventPage);
  await main(page).getByRole('link', { name: 'Course and rules' }).click();
  const loops = main(page).getByRole('group', { name: /^Loop \d$/ });
  await field(loops.nth(0), 'Distance (km)').fill('20');
  await main(page).getByRole('button', { name: 'Add a loop' }).click();
  // No hold at the vet gate, so the horse may ride on at once.
  await field(loops.nth(0), 'Rest after (minutes)').fill('0');
  await field(loops.nth(1), 'Distance (km)').fill('20');
  await expect(main(page)).toContainText('40 of 40 km');
  await main(page).getByRole('button', { name: 'Save course' }).click();
  await expect(page).toHaveURL(eventPage);

  const [vetNumber, finishNumber] = [freshNumber(), freshNumber()];
  await main(page).getByRole('link', { name: 'Officials' }).click();
  const invite = main(page).getByRole('form', { name: 'Invite an official' });
  for (const [number, gate] of [
    [vetNumber, 'Vet gate · 20 km'],
    [finishNumber, 'Finish · 40 km'],
  ] as const) {
    await invite.getByLabel('Mobile number').fill(number.spaced);
    await invite.getByLabel('Gate').selectOption({ label: gate });
    await invite.getByRole('button', { name: 'Send invitation' }).click();
    await expect(invite.getByRole('status')).toContainText(number.spaced);
  }

  // Each official accepts on their phone; the vet gate's will lose signal.
  const vetPhone = await browser.newContext({ serviceWorkers: 'block' });
  const vet = await vetPhone.newPage();
  await officialAtGate(vet, vetNumber, 'Vet gate · 20 km');
  const finish = await (await browser.newContext()).newPage();
  await officialAtGate(finish, finishNumber, 'Finish · 40 km');

  // The organiser starts the ride; it set off three hours ago, for believable speeds.
  await page.goto(eventPage);
  const onTheDay = main(page).getByRole('region', { name: 'On the day' });
  const competition = onTheDay.getByRole('listitem').filter({ hasText: 'CEI 1*' });
  await competition.getByRole('button', { name: 'Start' }).click();
  await expect(competition).toContainText('Live');
  // The officials open their gates again now that the ride is under way.
  for (const official of [vet, finish]) {
    await official.reload();
    await expect(main(official).getByRole('button', { name: 'Arrived: bib 31' })).toBeVisible();
  }
  await db.query(
    `UPDATE "Competition" c SET "startedAt" = now() - interval '3 hours'
     FROM "Event" e WHERE e.id = c."eventId" AND e.name->>'en' = $1`,
    [name],
  );

  // A fan follows the horse, then watches the home page and the live timing.
  const fanContext = await browser.newContext();
  const fan = await fanContext.newPage();
  await signUpAs(fan.request, 'Mona Fan');
  await fan.goto(`/en/horses?q=${encodeURIComponent(horse)}`);
  await main(fan)
    .getByRole('link', { name: new RegExp(horse) })
    .click();
  await main(fan)
    .getByRole('button', { name: /^Follow/ })
    .click();
  await expect(main(fan).getByRole('button', { name: /^Follow/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await fan.goto('/en');
  const stage = main(fan).getByRole('region', { name: 'Live now' });
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText(name);
  const following = main(fan).getByRole('region', { name: 'Following' });
  await expect(following.getByRole('listitem').filter({ hasText: horse })).toContainText(
    'Live · Not started',
  );
  const live = await fanContext.newPage();
  await live.goto(`${publicPage}?tab=live`);
  const timing = main(live).getByRole('table', { name: /Live timing/ });
  await expect(main(live)).toContainText('No times recorded yet');

  // At the vet gate there is no signal: the records wait on the phone, then go when it returns.
  const gate = main(vet);
  await vetPhone.setOffline(true);
  await gate.getByRole('button', { name: 'Arrived: bib 31' }).click();
  await gate.getByLabel('Heart rate (bpm): bib 31').fill('56');
  await gate.getByRole('button', { name: 'Presented: bib 31' }).click();
  await gate.getByRole('button', { name: 'Pass: bib 31' }).click();
  await gate.getByRole('button', { name: 'Departed: bib 31' }).click();
  await expect(gate.getByRole('status')).toContainText('5 records waiting to send');
  await vetPhone.setOffline(false);
  await expect(gate.getByRole('status')).toContainText('All records sent');

  // Without reloading, the fan sees the horse lead: on the track, beside it, and in the table.
  await expect(stage.getByRole('note')).toContainText(`#31 ${horse.toUpperCase()}`);
  await expect(following.getByRole('listitem').filter({ hasText: horse })).toContainText(
    /Live · 1st/,
  );
  await expect(timing.getByRole('row').nth(1)).toContainText(horse);
  await expect(timing.getByRole('row').nth(1)).toContainText('56');

  // It finishes and passes the final inspection.
  const line = main(finish);
  await line.getByRole('button', { name: 'Arrived: bib 31' }).click();
  await line.getByLabel('Heart rate (bpm): bib 31').fill('58');
  await line.getByRole('button', { name: 'Presented: bib 31' }).click();
  await line.getByRole('button', { name: 'Pass: bib 31' }).click();
  await expect(line.getByRole('status')).toContainText('All records sent');
  await expect(timing.getByRole('row').nth(1)).toContainText('40.0');

  // The organiser closes the ride: the results are final, and the fan hears of them.
  await page.goto(eventPage);
  await competition.getByRole('button', { name: 'Close' }).click();
  await competition.getByRole('button', { name: 'Close and publish the results' }).click();
  await expect(competition).toContainText('Closed');
  await expect(main(live)).toContainText('Final results');
  await expect(timing.getByRole('row').nth(1)).toContainText(horse);

  await fan.goto('/en/calendar');
  const bell = fan.getByRole('banner').getByRole('link', { name: /^Notifications/ });
  await expect(bell).toHaveAccessibleName(/Notifications: [1-9]\d* unread/);
  await bell.click();
  const news = main(fan).getByRole('list').getByRole('listitem');
  await expect(news.first()).toContainText('Results are out');
  await expect(news.first()).toContainText(horse);
  await expect(main(fan)).toContainText(`${horse} finished`);
});
