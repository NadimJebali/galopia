import { expect, type Page } from '@playwright/test';
import { signUpAs } from './accounts';
import { API } from './ride';
import { uniqueName } from './names';

const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

/**
 * An organiser's race with four runners (Zarzis bib 41, Borj 42, Sabra 43, Medjez 44), made
 * through the API with `page` signed in as the organiser; with `start`, it is under way.
 */
export async function race(page: Page, { start = false } = {}) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = uniqueName('Ksar Saïd Races');
  const res = await page.request.post(`${API}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'سباقات قصر السعيد' },
      venue: { en: 'Ksar Saïd racecourse', fr: 'Hippodrome de Ksar Saïd', ar: 'قصر السعيد' },
      governorate: 'manouba',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'RACING', class: 'Maiden 1,800 m', startsAt: `${day(30)}T15:00` },
      ],
    },
  });
  expect(res.status()).toBe(201);
  const event = await res.json();
  const competition = event.competitions[0];
  const base = `${API}/organiser/events/${event.id}/competitions/${competition.id}`;
  for (const [bib, rider, horse] of [
    [41, 'Walid Chaabane', 'Zarzis'],
    [42, 'Anouar Kefi', 'Borj'],
    [43, 'Mehdi Toumi', 'Sabra'],
    [44, 'Sami Laabidi', 'Medjez'],
  ] as const) {
    const entry = await page.request.post(`${base}/entries`, {
      data: { bib, rider: { name: rider }, horse: { name: horse }, club: null },
    });
    expect(entry.status()).toBe(201);
  }
  if (start) expect((await page.request.post(`${base}/start`)).status()).toBe(200);
  const view = async () =>
    (await page.request.get(`${API}/competitions/${competition.id}/race`)).json();
  return { event, competition, base, view };
}
