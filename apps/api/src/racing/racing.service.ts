import type { LocalizedText } from '@galopia/db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { logChanges } from '../changes/changes.js';
import { DatabaseService } from '../database/database.service.js';
import type { Race, RaceCardInput, RaceResultInput } from './racing.schemas.js';
import { readRace, readResult } from './racing.js';

/** Races: their card and result, as organisers enter them. */
@Injectable()
export class RacingService {
  constructor(private readonly db: DatabaseService) {}

  /** A race's card and result. Public. */
  async view(competitionId: string): Promise<Race> {
    const race = await readRace(this.db.client, competitionId);
    if (!race) throw new NotFoundException('No such race');
    return race;
  }

  /** The competition, if it is one of this organiser's races, with what the logs need. */
  private async organisers(organiserId: string, eventId: string, competitionId: string) {
    const c = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      include: {
        entries: {
          include: { horse: { select: { name: true } }, raceResult: true },
          orderBy: { bib: 'asc' },
        },
      },
    });
    if (!c) throw new NotFoundException('No such competition among your events');
    if (c.discipline !== 'RACING') {
      throw new BadRequestException('Only races have a race card and a result');
    }
    return c;
  }

  /** Sets the race's distance and going, and every runner's card details. */
  async setCard(organiserId: string, eventId: string, competitionId: string, input: RaceCardInput) {
    const c = await this.organisers(organiserId, eventId, competitionId);
    if (c.status === 'CLOSED') throw new ConflictException('A closed race’s card can’t change');
    const entered = c.entries.filter((e) => e.status === 'ENTERED').map((e) => e.id);
    const ids = input.runners.map((r) => r.entryId);
    if (
      ids.length !== entered.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !entered.includes(id))
    ) {
      throw new BadRequestException('List every runner entered, once each');
    }
    const draws = input.runners.flatMap((r) => (r.draw === null ? [] : [r.draw]));
    if (new Set(draws).size !== draws.length) {
      throw new BadRequestException('Two runners have the same draw');
    }
    const card = (
      distanceM: number | null,
      going: string | null,
      runners: { bib: number | null; trainer: string | null; draw: number | null }[],
    ) => ({ distanceM, going, runners });
    const before = card(c.distanceM, c.going, c.entries);
    await this.db.client.$transaction(async (tx) => {
      // Draws move between runners: free them first, as each must stay unique.
      await tx.entry.updateMany({ where: { competitionId }, data: { draw: null } });
      for (const { entryId, silks, ...r } of input.runners) {
        await tx.entry.update({
          where: { id: entryId },
          data: {
            ...r,
            silkColour: silks?.colour ?? null,
            silkSecondColour: silks?.secondColour ?? null,
            silkPattern: silks?.pattern ?? null,
          },
        });
      }
      await tx.competition.update({
        where: { id: competitionId },
        data: { distanceM: input.distanceM, going: input.going },
      });
      const after = await tx.entry.findMany({ where: { competitionId }, orderBy: { bib: 'asc' } });
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'UPDATED',
          before: { ...before, runners: before.runners.map(cardOf) },
          after: card(input.distanceM, input.going, after.map(cardOf)),
        },
      ]);
    });
    return this.view(competitionId);
  }

  /**
   * Enters or corrects the result while the race is live, replacing any entered before; logged
   * with the result it replaced.
   */
  async setResult(
    organiserId: string,
    eventId: string,
    competitionId: string,
    input: RaceResultInput | null,
  ) {
    const c = await this.organisers(organiserId, eventId, competitionId);
    if (c.status !== 'LIVE') {
      throw new ConflictException('The result is entered while the race is live');
    }
    const entered = c.entries.filter((e) => e.status === 'ENTERED').map((e) => e.id);
    const rows = input && readResult(competitionId, entered, input);
    if (typeof rows === 'string') throw new BadRequestException(rows);
    const had = c.entries.some((e) => e.raceResult);
    if (!rows && !had) throw new NotFoundException('No result entered');
    const summary = (results: { entryId: string; outcome: string; position?: number | null }[]) => {
      const horse = (id: string) => {
        const e = c.entries.find((x) => x.id === id)!;
        return { bib: e.bib, horse: (e.horse.name as LocalizedText).en };
      };
      const first = results.find((r) => r.position === 1);
      return {
        winner: first ? horse(first.entryId).horse : null,
        runners: results.map((r) => ({ ...horse(r.entryId), ...r, entryId: undefined })),
      };
    };
    const before = had
      ? summary(
          c.entries
            .flatMap((e) => (e.raceResult ? [e.raceResult] : []))
            .toSorted((a, b) => (a.finishOrder ?? 99) - (b.finishOrder ?? 99))
            .map(({ entryId, outcome, position, margin, lengths, timeCs }) => ({
              entryId,
              outcome,
              position,
              margin,
              lengths,
              time: timeCs === null ? null : timeCs / 100,
            })),
        )
      : null;
    await this.db.client.$transaction(async (tx) => {
      await tx.raceResult.deleteMany({ where: { competitionId } });
      if (rows) await tx.raceResult.createMany({ data: rows });
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'RACE_RESULT',
          subjectId: competitionId,
          action: !rows ? 'DELETED' : had ? 'UPDATED' : 'CREATED',
          before,
          after:
            rows &&
            summary(
              rows.map(({ entryId, outcome, position, margin, lengths, timeCs }) => ({
                entryId,
                outcome,
                position,
                margin,
                lengths,
                time: timeCs == null ? null : timeCs / 100,
              })),
            ),
        },
      ]);
    });
    return rows ? this.view(competitionId) : undefined;
  }
}

const cardOf = (e: {
  bib: number | null;
  trainer: string | null;
  draw: number | null;
  weightKg?: number | null;
  rating?: number | null;
  silkColour?: string | null;
  silkSecondColour?: string | null;
  silkPattern?: string | null;
}) => ({
  bib: e.bib,
  trainer: e.trainer,
  draw: e.draw,
  weightKg: e.weightKg ?? null,
  rating: e.rating ?? null,
  silks: e.silkColour ? [e.silkColour, e.silkSecondColour, e.silkPattern].join(' ') : null,
});
