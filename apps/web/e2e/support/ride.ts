import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { signUpAs } from './accounts';
import { db } from './db';
import { API_PORT } from './env';
import { freshNumber, latestCodeFor } from './texts';
import { uniqueName } from './names';

const main = (page: Page) => page.getByRole('main');
const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
export const API = `http://localhost:${API_PORT}`;

/**
 * An organiser's 80 km ride with a vet gate at 40 km, the finish, two horses (Chergui, bib 21,
 * and Ghibli, bib 22), and an official invited to each gate. Made through the API, with `page`
 * signed in as the organiser. Started `hoursAgo` hours ago (one by default) unless `start` is false.
 * The vet gate's compulsory rest is `restMinutes` (40 by default).
 */
export async function rideUnderWay(
  page: Page,
  { start = true, hoursAgo = 1, restMinutes = 40 } = {},
) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = uniqueName('Kebili Ride');
  const res = await page.request.post(`${API}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'رحلة قبلي' },
      venue: { en: 'Kebili', fr: 'Kébili', ar: 'قبلي' },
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
  const competition = event.competitions[0];
  const base = `${API}/organiser/events/${event.id}/competitions/${competition.id}`;
  const course = await (
    await page.request.put(`${base}/course`, {
      data: {
        loops: [
          { distanceKm: 40, restMinutes },
          { distanceKm: 40, restMinutes: 0 },
        ],
        checkpoints: [],
        rules: { heartRateLimit: 64, presentationMinutes: 15 },
      },
    })
  ).json();
  const entries: Record<string, { id: string; horse: { id: string } }> = {};
  for (const [bib, rider, horse] of [
    [21, 'Sami Douzi', 'Chergui'],
    [22, 'Rania Mejri', 'Ghibli'],
  ] as const) {
    const entry = await page.request.post(`${base}/entries`, {
      data: { bib, rider: { name: rider }, horse: { name: horse }, club: null },
    });
    expect(entry.status()).toBe(201);
    entries[horse] = await entry.json();
  }
  // One official at the vet gate, one at the finish.
  const [number, finishNumber] = [freshNumber(), freshNumber()];
  for (const [phone, gate] of [
    [number, course.gates[0]],
    [finishNumber, course.gates[1]],
  ] as const) {
    const invite = await page.request.post(`${base}/officials`, {
      data: { phoneNumber: phone.e164, gateId: gate.id },
    });
    expect(invite.status()).toBe(201);
  }
  if (start) {
    expect((await page.request.post(`${base}/start`)).status()).toBe(200);
    await db.query(
      'UPDATE "Competition" SET "startedAt" = now() - make_interval(hours => $2) WHERE id = $1',
      [competition.id, hoursAgo],
    );
  }
  return { event, competition, course, base, entries, number, finishNumber };
}

/** The official signs in with their number and accepts the invitation. */
export async function officialAtGate(
  page: Page,
  number: ReturnType<typeof freshNumber>,
  gate = 'Vet gate · 40 km',
) {
  // Each official signs in from their own phone, so from their own address: the suite would
  // otherwise use up one address's hourly allowance of codes. (A documentation range, RFC 5737.)
  await page.setExtraHTTPHeaders({
    'X-Forwarded-For': `203.0.113.${1 + Math.floor(Math.random() * 254)}`,
  });
  await page.goto('/en/officials');
  await main(page).getByLabel('Mobile number').filter({ visible: true }).fill(number.spaced);
  await main(page).getByRole('button', { name: 'Send code' }).click();
  await expect(main(page)).toContainText('We texted a 6-digit code');
  await main(page)
    .getByLabel('Six-digit code')
    .filter({ visible: true })
    .pressSequentially(await latestCodeFor(number.e164));
  await main(page).getByRole('button', { name: 'Accept' }).click();
  await main(page).getByRole('link', { name: 'Open the gate' }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(gate);
}

/** Tunisia's wall-clock time (UTC+1 all year) at a moment, as the app shows it. */
export const tunisClock = (ms: number, seconds = true) =>
  new Date(ms + 3_600_000).toISOString().slice(11, seconds ? 19 : 16);

/**
 * A ride under way (`page` signed in as its organiser), and its vet-gate official signed in on
 * a phone of their own. `setUp` runs on the phone's page before it opens anything.
 */
export async function officialOnPhone(
  page: Page,
  browser: Browser,
  {
    setUp,
    phoneOptions,
  }: { setUp?: (p: Page) => Promise<void>; phoneOptions?: BrowserContextOptions } = {},
) {
  const { event, competition, base, number } = await rideUnderWay(page);
  const phone = await browser.newContext(phoneOptions);
  const official = await phone.newPage();
  await setUp?.(official);
  await officialAtGate(official, number);
  /** A horse's standing on the server, by bib. */
  const horse = async (bib: number) => {
    const res = await page.request.get(`${API}/competitions/${competition.id}/standings`);
    const { standings } = await res.json();
    return standings.find((s: { entry: { bib: number } }) => s.entry.bib === bib);
  };
  return { phone, official, gate: main(official), horse, event, competition, base };
}
