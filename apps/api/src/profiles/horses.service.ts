import type { LocalizedText, Prisma } from '@galopia/db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { history, toHistoryItem } from './history.js';
import { namePage, nameMatches, thisYear } from './profiles.js';
import {
  AGE_BANDS,
  type HorseProfile,
  type HorseSummary,
  type HorsesQuery,
} from './profiles.schemas.js';

const latestEntry = {
  orderBy: { competition: { startsAt: 'desc' } },
  take: 1,
  select: { rider: { select: { id: true, name: true } } },
} satisfies Prisma.Horse$entriesArgs;
export const horseForSummary = {
  club: { select: { name: true } },
  entries: latestEntry,
  _count: { select: { entries: true } },
} satisfies Prisma.HorseInclude;

export function toHorseSummary(
  horse: Prisma.HorseGetPayload<{ include: typeof horseForSummary }>,
): HorseSummary {
  const rider = horse.entries[0]?.rider;
  return {
    id: horse.id,
    name: horse.name as LocalizedText,
    discipline: horse.discipline,
    breed: horse.breed,
    sex: horse.sex,
    colour: horse.colour,
    bornYear: horse.bornYear,
    age: horse.bornYear === null ? null : thisYear() - horse.bornYear,
    governorate: horse.governorate,
    rider: rider ? { id: rider.id, name: rider.name as LocalizedText } : null,
    club: (horse.club?.name as LocalizedText | undefined) ?? null,
    entries: horse._count.entries,
    isSample: horse.isSample,
  };
}

@Injectable()
export class HorsesService {
  constructor(private readonly db: DatabaseService) {}

  /** A page of horses by name, filtered by discipline, age band and governorate. */
  async list({ q, discipline, age, governorate, ...paging }: HorsesQuery) {
    const band = age && AGE_BANDS[age];
    const horses = await this.db.client.horse.findMany({
      where: {
        ...nameMatches(q),
        discipline,
        governorate,
        ...(band && { bornYear: { gte: thisYear() - band[1], lte: thisYear() - band[0] } }),
      },
      select: { id: true, name: true },
    });
    return namePage(horses, paging, async (ids) =>
      (
        await this.db.client.horse.findMany({
          where: { id: { in: ids } },
          include: horseForSummary,
        })
      ).map(toHorseSummary),
    );
  }

  async get(id: string): Promise<HorseProfile> {
    const horse = await this.db.client.horse.findUnique({
      where: { id },
      include: { ...horseForSummary, entries: history },
    });
    if (!horse) throw new NotFoundException('No such horse');
    return {
      ...toHorseSummary(horse),
      owner: (horse.owner as LocalizedText | null) ?? null,
      feiId: horse.feiId,
      passport: horse.passport,
      history: horse.entries.map(toHistoryItem),
    };
  }
}
