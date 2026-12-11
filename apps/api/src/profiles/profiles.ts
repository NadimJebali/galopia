import { nameKey } from '@galopia/db';
import { toTunisDate } from '../tunis-time.js';

/** The year in Tunisia: ages count from it. */
export const thisYear = () => Number(toTunisDate(new Date()).slice(0, 4));

/** A name filter: the Latin name without regard to case or accents, or the Arabic one. */
export function nameMatches(q: string | undefined) {
  if (!q) return {};
  const key = nameKey(q);
  return {
    OR: [
      ...(key ? [{ nameKey: { contains: key } }] : []),
      { name: { path: ['ar'], string_contains: q } },
    ],
  };
}

/**
 * One page of a list, in name order as the names read in `lang` (ties by id, so pages never
 * overlap): sorted from the ids and names only, then `load` fetches the page's rows in full.
 */
export async function namePage<T extends { id: string }>(
  rows: { id: string; name: unknown }[],
  {
    lang = 'en',
    offset = 0,
    limit = 30,
  }: { lang?: 'en' | 'fr' | 'ar'; offset?: number; limit?: number },
  load: (ids: string[]) => Promise<T[]>,
) {
  const collator = new Intl.Collator(lang);
  const name = (row: { name: unknown }) => (row.name as Record<string, string>)[lang] ?? '';
  const sorted = rows.toSorted(
    (a, b) => collator.compare(name(a), name(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const ids = sorted.slice(offset, offset + limit).map((r) => r.id);
  const byId = new Map((await load(ids)).map((row) => [row.id, row]));
  return {
    items: ids.map((id) => byId.get(id)!),
    total: sorted.length,
    next: offset + limit < sorted.length ? offset + limit : null,
  };
}
