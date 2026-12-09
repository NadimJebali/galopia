import type { LocalizedText, Prisma } from '@galopia/db';
import type { Entry } from './entries.schemas.js';

export const orderEntries = [
  { bib: { sort: 'asc', nulls: 'last' } },
  { createdAt: 'asc' },
] satisfies Prisma.EntryOrderByWithRelationInput[];

export const withNames = {
  rider: { select: { id: true, name: true } },
  horse: { select: { id: true, name: true } },
  club: { select: { name: true } },
} satisfies Prisma.EntryInclude;

/** A competition's entries, ready for `toEntry`: by bib, then those without one in entry order. */
export const withEntries = {
  entries: { include: withNames, orderBy: orderEntries },
} satisfies Prisma.CompetitionInclude;

export function toEntry(entry: Prisma.EntryGetPayload<{ include: typeof withNames }>): Entry {
  return {
    id: entry.id,
    bib: entry.bib,
    status: entry.status,
    rider: { id: entry.rider.id, name: entry.rider.name as LocalizedText },
    horse: { id: entry.horse.id, name: entry.horse.name as LocalizedText },
    club: (entry.club?.name as LocalizedText | undefined) ?? null,
  };
}
