import type { JumpingRoundKind } from '@galopia/db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { logChanges } from '../changes/changes.js';
import { DatabaseService } from '../database/database.service.js';
import type {
  Arena,
  ArenaInput,
  JumpingClass,
  RoundInput,
  RoundView,
  StartOrderInput,
} from './jumping.schemas.js';
import { readJumpingClass, toArena, withJumping } from './jumping.js';
import { scoreRound } from './ranking.js';

/** Show-jumping classes: their course, start order and results, as organisers enter them. */
@Injectable()
export class JumpingService {
  constructor(private readonly db: DatabaseService) {}

  /** A show-jumping class's course and standings. Public. */
  async view(competitionId: string): Promise<JumpingClass> {
    const found = await readJumpingClass(this.db.client, competitionId);
    if (!found) throw new NotFoundException('No such show-jumping class');
    return found;
  }

  /** The competition, if it is one of this organiser's show-jumping classes. */
  private async organisers(organiserId: string, eventId: string, competitionId: string) {
    const c = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      include: withJumping,
    });
    if (!c) throw new NotFoundException('No such competition among your events');
    if (c.discipline !== 'SHOW_JUMPING') {
      throw new BadRequestException('Only show-jumping classes have an arena and rounds');
    }
    return c;
  }

  /**
   * Replaces the course. Fences sent with their id keep it, so the rounds that knocked them still
   * do; a fence knocked in a round can't be removed.
   */
  async setArena(
    organiserId: string,
    eventId: string,
    competitionId: string,
    input: ArenaInput,
  ): Promise<Arena> {
    const existing = await this.organisers(organiserId, eventId, competitionId);
    if (existing.status === 'CLOSED') {
      throw new ConflictException('A closed class’s course can’t change');
    }
    const numbers = input.fences.map((f) => f.number);
    if (new Set(numbers).size !== numbers.length) {
      throw new BadRequestException('Two fences have the same number');
    }
    const known = new Set(existing.fences.map((f) => f.id));
    const kept = new Set(input.fences.flatMap((f) => (f.id && known.has(f.id) ? [f.id] : [])));
    const removed = existing.fences.filter((f) => !kept.has(f.id)).map((f) => f.id);
    const knocked = existing.entries.some((e) =>
      e.rounds.some((r) => r.knocked.some((id) => removed.includes(id))),
    );
    if (knocked) throw new BadRequestException('A fence knocked in a round can’t be removed');

    return this.db.client.$transaction(async (tx) => {
      await tx.fence.deleteMany({ where: { competitionId, id: { in: removed } } });
      // Numbers move between fences: free them first, as each must stay unique.
      for (const id of kept) await tx.fence.update({ where: { id }, data: { number: `#${id}` } });
      for (const [position, { id, ...f }] of input.fences.entries()) {
        const data = { ...f, x: f.x ?? null, y: f.y ?? null, position };
        if (id && kept.has(id)) await tx.fence.update({ where: { id }, data });
        else await tx.fence.create({ data: { ...data, competitionId } });
      }
      const saved = await tx.competition.update({
        where: { id: competitionId },
        data: {
          timeAllowedS: input.timeAllowedS,
          jumpOffTimeAllowedS: input.jumpOffTimeAllowedS,
          arenaLengthM: input.arenaLengthM,
          arenaWidthM: input.arenaWidthM,
        },
        include: { fences: { orderBy: { position: 'asc' } } },
      });
      const arena = toArena(saved);
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'UPDATED',
          before: toArena(existing),
          after: arena,
        },
      ]);
      return arena;
    });
  }

  /** Sets the start order: every horse entered, once, in the order they go. */
  async setStartOrder(
    organiserId: string,
    eventId: string,
    competitionId: string,
    { entryIds }: StartOrderInput,
  ) {
    const c = await this.organisers(organiserId, eventId, competitionId);
    if (c.status === 'CLOSED') throw new ConflictException('The class is closed');
    const entered = new Set(c.entries.map((e) => e.id));
    if (
      entryIds.length !== entered.size ||
      new Set(entryIds).size !== entryIds.length ||
      entryIds.some((id) => !entered.has(id))
    ) {
      throw new BadRequestException('List every horse entered, once each');
    }
    const order = (ids: (string | null)[]) =>
      ids.map((id) => c.entries.find((e) => e.id === id)?.bib ?? null);
    const before = c.entries
      .filter((e) => e.startOrder !== null)
      .toSorted((a, b) => a.startOrder! - b.startOrder!)
      .map((e) => e.id);
    await this.db.client.$transaction(async (tx) => {
      await tx.entry.updateMany({ where: { competitionId }, data: { startOrder: null } });
      for (const [i, id] of entryIds.entries()) {
        await tx.entry.update({ where: { id }, data: { startOrder: i + 1 } });
      }
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'UPDATED',
          before: { startOrder: order(before) },
          after: { startOrder: order(entryIds) },
        },
      ]);
    });
    return this.view(competitionId);
  }

  /** The class and entry for a round, checked: the class is live and the horse in it. */
  private async forRound(
    organiserId: string,
    eventId: string,
    competitionId: string,
    entryId: string,
  ) {
    const c = await this.organisers(organiserId, eventId, competitionId);
    if (c.status !== 'LIVE') {
      throw new ConflictException('Results are entered while the class is live');
    }
    const entry = c.entries.find((e) => e.id === entryId);
    if (!entry) throw new NotFoundException('No such horse entered in this class');
    return { c, entry };
  }

  /** Enters or corrects a pair's round. Penalties and placings are worked out from it. */
  async setRound(
    organiserId: string,
    eventId: string,
    competitionId: string,
    entryId: string,
    round: JumpingRoundKind,
    input: RoundInput,
  ): Promise<RoundView> {
    const { c, entry } = await this.forRound(organiserId, eventId, competitionId, entryId);
    const jumpOff = round === 'JUMP_OFF';
    if (jumpOff) {
      const standing = (await this.view(competitionId)).standings.find(
        (s) => s.entry.id === entryId,
      );
      if (!standing?.qualified) {
        throw new BadRequestException('Only pairs equal on penalties for first place jump off');
      }
    }
    const knocked = input.outcome === 'COMPLETED' ? input.knocked : [];
    const fences = new Map(c.fences.map((f) => [f.id, f]));
    if (knocked.some((id) => !fences.has(id) || (jumpOff && !fences.get(id)!.inJumpOff))) {
      throw new BadRequestException(
        jumpOff ? 'Knocked fences must be in the jump-off' : 'Knocked fences must be on the course',
      );
    }
    const data = {
      outcome: input.outcome,
      reason: input.outcome === 'ELIMINATED' ? input.reason : null,
      knocked: [...new Set(knocked)],
      disobediences: input.outcome === 'COMPLETED' ? input.disobediences : 0,
      timeCs: input.outcome === 'COMPLETED' ? Math.round(input.time * 100) : null,
    };
    const allowed = jumpOff ? c.jumpOffTimeAllowedS : c.timeAllowedS;
    const old = entry.rounds.find((r) => r.round === round);
    return this.db.client.$transaction(async (tx) => {
      const saved = await tx.jumpingRound.upsert({
        where: { entryId_round: { entryId, round } },
        update: data,
        create: { ...data, competitionId, entryId, round },
      });
      const after = scoreRound(saved, allowed);
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'JUMPING_ROUND',
          subjectId: saved.id,
          action: old ? 'UPDATED' : 'CREATED',
          before: old && { round, entryId, ...scoreRound(old, allowed) },
          after: { round, entryId, ...after },
        },
      ]);
      return after;
    });
  }

  /** Takes back a round entered by mistake. */
  async deleteRound(
    organiserId: string,
    eventId: string,
    competitionId: string,
    entryId: string,
    round: JumpingRoundKind,
  ) {
    const { c, entry } = await this.forRound(organiserId, eventId, competitionId, entryId);
    const old = entry.rounds.find((r) => r.round === round);
    if (!old) throw new NotFoundException('No such round entered');
    const allowed = round === 'JUMP_OFF' ? c.jumpOffTimeAllowedS : c.timeAllowedS;
    await this.db.client.$transaction(async (tx) => {
      await tx.jumpingRound.delete({ where: { id: old.id } });
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'JUMPING_ROUND',
          subjectId: old.id,
          action: 'DELETED',
          before: { round, entryId, ...scoreRound(old, allowed) },
        },
      ]);
    });
  }
}
