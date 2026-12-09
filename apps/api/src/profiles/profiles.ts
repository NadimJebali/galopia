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
