import type { Discipline, LocalizedText, Prisma } from '@galopia/db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { history, toHistoryItem } from './history.js';
import { namePage, nameMatches, thisYear } from './profiles.js';
import type { RiderProfile, RiderSummary, RidersQuery } from './profiles.schemas.js';

export const riderForSummary = {
  club: { select: { id: true, name: true } },
} satisfies Prisma.RiderInclude;
type RiderRow = Prisma.RiderGetPayload<{ include: typeof riderForSummary }>;
const DISCIPLINE_ORDER: Discipline[] = ['ENDURANCE', 'SHOW_JUMPING', 'RACING'];

/**
 * Riders' summaries, in the order given. Their disciplines and entries are counted in the
 * database, in one query, rather than by loading every entry.
 */
export async function riderSummaries(
  db: DatabaseService['client'],
  riders: RiderRow[],
): Promise<RiderSummary[]> {
  const ids = riders.map((r) => r.id);
  const counts = ids.length
    ? await db.$queryRaw<{ riderId: string; entries: number; disciplines: Discipline[] }[]>`
        SELECT e."riderId", count(*)::int AS entries,
               array_agg(DISTINCT c.discipline::text) AS disciplines
        FROM "Entry" e JOIN "Competition" c ON c.id = e."competitionId"
        WHERE e."riderId" = ANY(${ids}::uuid[])
        GROUP BY e."riderId"`
    : [];
  const byRider = new Map(counts.map((c) => [c.riderId, c]));
  return riders.map((rider) => {
    const count = byRider.get(rider.id);
    return {
      id: rider.id,
      name: rider.name as LocalizedText,
      club: rider.club ? { id: rider.club.id, name: rider.club.name as LocalizedText } : null,
      governorate: rider.governorate,
      disciplines: DISCIPLINE_ORDER.filter((d) => count?.disciplines.includes(d)),
      entries: count?.entries ?? 0,
      isSample: rider.isSample,
    };
  });
}

@Injectable()
export class RidersService {
  constructor(private readonly db: DatabaseService) {}

  /** A page of riders by name, filtered by club. */
  async list({ q, club, ...paging }: RidersQuery) {
    const riders = await this.db.client.rider.findMany({
      where: { ...nameMatches(q), clubId: club },
      select: { id: true, name: true },
    });
    return namePage(riders, paging, async (ids) =>
      riderSummaries(
        this.db.client,
        await this.db.client.rider.findMany({
          where: { id: { in: ids } },
          include: riderForSummary,
        }),
      ),
    );
  }

  async get(id: string): Promise<RiderProfile> {
    const [rider, entries] = await Promise.all([
      this.db.client.rider.findUnique({ where: { id }, include: riderForSummary }),
      this.db.client.entry.findMany({
        where: { riderId: id },
        ...history,
        include: {
          ...history.include,
          horse: { select: { id: true, name: true, breed: true, bornYear: true } },
        },
      }),
    ]);
    if (!rider) throw new NotFoundException('No such rider');
    const horses = new Map<string, RiderProfile['horses'][number]>();
    for (const { horse } of entries) {
      if (horses.has(horse.id)) continue;
      horses.set(horse.id, {
        id: horse.id,
        name: horse.name as LocalizedText,
        breed: horse.breed,
        age: horse.bornYear === null ? null : thisYear() - horse.bornYear,
      });
    }
    const [summary] = await riderSummaries(this.db.client, [rider]);
    return {
      ...summary!,
      licence: rider.licence,
      feiId: rider.feiId,
      bornYear: rider.bornYear,
      horses: [...horses.values()],
      history: entries.map(toHistoryItem),
    };
  }

  /** Every club, by name. */
  async clubs() {
    const clubs = await this.db.client.club.findMany({ orderBy: { nameKey: 'asc' } });
    return clubs.map((c) => ({ id: c.id, name: c.name as LocalizedText }));
  }
}
