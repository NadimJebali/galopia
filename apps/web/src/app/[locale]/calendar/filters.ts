import type { ApiEvent } from '@/lib/api/client';

/**
 * The calendar's filters, as they appear in the address (readable values, so a filtered
 * calendar can be shared): ?tab=results&discipline=show-jumping&governorate=tozeur&status=live
 */
export const DISCIPLINES = {
  endurance: 'ENDURANCE',
  'show-jumping': 'SHOW_JUMPING',
  racing: 'RACING',
} as const satisfies Record<string, ApiEvent['discipline']>;

export const STATUSES = { live: 'LIVE', 'entries-open': 'ENTRIES_OPEN' } as const satisfies Record<
  string,
  ApiEvent['status']
>;

export type Filters = {
  tab: 'upcoming' | 'results';
  discipline?: keyof typeof DISCIPLINES;
  governorate?: string;
  /** A status, or what the signed-in visitor follows. */
  status?: keyof typeof STATUSES | 'following';
};

type SearchParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isKey = <T extends object>(map: T, v: string | undefined): v is Extract<keyof T, string> =>
  v !== undefined && Object.hasOwn(map, v);

/** Reads the filters from the address; values it does not know are ignored. */
export function parseFilters(params: SearchParams, governorates: readonly string[]): Filters {
  const discipline = one(params.discipline);
  const governorate = one(params.governorate);
  const status = one(params.status);
  const tab = one(params.tab) === 'results' ? 'results' : 'upcoming';
  return {
    tab,
    discipline: isKey(DISCIPLINES, discipline) ? discipline : undefined,
    governorate: governorate && governorates.includes(governorate) ? governorate : undefined,
    // Status only narrows upcoming events; results are all finished.
    status:
      tab === 'upcoming' && (isKey(STATUSES, status) || status === 'following')
        ? status
        : undefined,
  };
}

/** The address query for a set of filters, leaving out what is not set. */
export function filtersQuery({
  tab,
  discipline,
  governorate,
  status,
}: Filters): Record<string, string> {
  return Object.fromEntries(
    Object.entries({
      tab: tab === 'results' ? 'results' : undefined,
      discipline,
      governorate,
      status,
    }).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}
