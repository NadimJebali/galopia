import type { Discipline, LocalizedText, Prisma } from '@galopia/db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { history, toHistoryItem } from './history.js';
import { nameMatches, thisYear } from './profiles.js';
import type { RiderProfile, RiderSummary, RidersQuery } from './profiles.schemas.js';

export const riderForSummary = {
  club: { select: { id: true, name: true } },
  entries: { select: { competition: { select: { discipline: true } } } },
} satisfies Prisma.RiderInclude;
const DISCIPLINE_ORDER: Discipline[] = ['ENDURANCE', 'SHOW_JUMPING', 'RACING'];

export function toRiderSummary(
  rider: Prisma.RiderGetPayload<{ include: typeof riderForSummary }>,
): RiderSummary {
  const disciplines = new Set(rider.entries.map((e) => e.competition.discipline));
  return {
    id: rider.id,
    name: rider.name as LocalizedText,
    club: rider.club ? { id: rider.club.id, name: rider.club.name as LocalizedText } : null,
    governorate: rider.governorate,
    disciplines: DISCIPLINE_ORDER.filter((d) => disciplines.has(d)),
    entries: rider.entries.length,
    isSample: rider.isSample,
  };
}

@Injectable()
export class RidersService {
  constructor(private readonly db: DatabaseService) {}

  async list({ q, club }: RidersQuery): Promise<RiderSummary[]> {
    const riders = await this.db.client.rider.findMany({
      where: { ...nameMatches(q), clubId: club },
      include: riderForSummary,
      orderBy: { nameKey: 'asc' },
    });
    return riders.map(toRiderSummary);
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
    return {
      ...toRiderSummary(rider),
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
