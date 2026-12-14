import { expect, type Page } from '@playwright/test';
import { signUpAs } from './accounts';
import { API } from './ride';
import { uniqueName } from './names';

const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

/**
 * An organiser's show-jumping class with three pairs (Ramla bib 31, Sirocco 32, Tamra 33), made
 * through the API with `page` signed in as the organiser. With `course`, it has a five-fence
 * course (1, 2, 3, 4 and 5; 1, 3 and 5 in the jump-off) and 60 s allowed, 40 in the jump-off;
 * with `start`, it is live.
 */
export async function jumpingClass(page: Page, { course = true, start = true } = {}) {
  await signUpAs(page.request, 'Karim Organiser', 'fan,organiser');
  const name = uniqueName('Hammamet Jumping');
  const res = await page.request.post(`${API}/organiser/events`, {
    data: {
      name: { en: name, fr: name, ar: 'قفز الحمامات' },
      venue: { en: 'Hammamet', fr: 'Hammamet', ar: 'الحمامات' },
      governorate: 'nabeul',
      startDate: day(30),
      endDate: day(30),
      description: { en: '', fr: '', ar: '' },
      competitions: [
        { discipline: 'SHOW_JUMPING', class: 'CSN 2* 1.20 m', startsAt: `${day(30)}T15:00` },
      ],
    },
  });
  expect(res.status()).toBe(201);
  const event = await res.json();
  const competition = event.competitions[0];
  const base = `${API}/organiser/events/${event.id}/competitions/${competition.id}`;
  if (course) {
    const arena = await page.request.put(`${base}/arena`, {
      data: {
        timeAllowedS: 60,
        jumpOffTimeAllowedS: 40,
        arenaLengthM: 80,
        arenaWidthM: 60,
        fences: ['1', '2', '3', '4', '5'].map((number, i) => ({
          number,
          type: i === 1 ? 'OXER' : 'VERTICAL',
          inJumpOff: i % 2 === 0,
          x: 12 + i * 14,
          y: 30,
          angle: 0,
        })),
      },
    });
    expect(arena.status()).toBe(200);
  }
  for (const [bib, rider, horse] of [
    [31, 'Hela Trabelsi', 'Ramla'],
    [32, 'Omar Jaziri', 'Sirocco'],
    [33, 'Nadia Ferchichi', 'Tamra'],
  ] as const) {
    const entry = await page.request.post(`${base}/entries`, {
      data: { bib, rider: { name: rider }, horse: { name: horse }, club: null },
    });
    expect(entry.status()).toBe(201);
  }
  if (start) expect((await page.request.post(`${base}/start`)).status()).toBe(200);
  const jumping = async () =>
    (await page.request.get(`${API}/competitions/${competition.id}/jumping`)).json();
  return { event, competition, base, jumping };
}
