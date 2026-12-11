import type { LocalizedText, Prisma } from '@galopia/db';
import { withNames } from '../entries/entries.js';
import type { Arena, JumpingClass } from './jumping.schemas.js';
import { rank, scoreRound } from './ranking.js';

type Db = Prisma.TransactionClient;

export const withJumping = {
  fences: { orderBy: { position: 'asc' } },
  entries: { where: { status: 'ENTERED' }, include: { ...withNames, rounds: true } },
} satisfies Prisma.CompetitionInclude;
type Jumping = Prisma.CompetitionGetPayload<{ include: typeof withJumping }>;

export const toArena = (c: Omit<Jumping, 'entries'>): Arena => ({
  timeAllowedS: c.timeAllowedS,
  jumpOffTimeAllowedS: c.jumpOffTimeAllowedS,
  arena: { lengthM: c.arenaLengthM, widthM: c.arenaWidthM },
  fences: c.fences.map((f) => ({
    id: f.id,
    number: f.number,
    type: f.type,
    inJumpOff: f.inJumpOff,
    x: f.x,
    y: f.y,
    angle: f.angle,
  })),
});

export function toJumpingClass(c: Jumping): JumpingClass {
  const starters = c.entries.map((e) => {
    const round = (kind: 'ROUND_1' | 'JUMP_OFF', allowed: number | null) => {
      const r = e.rounds.find((x) => x.round === kind);
      return r ? scoreRound(r, allowed) : null;
    };
    return {
      startOrder: e.startOrder,
      entry: {
        id: e.id,
        bib: e.bib,
        rider: { id: e.rider.id, name: e.rider.name as LocalizedText },
        horse: { id: e.horse.id, name: e.horse.name as LocalizedText },
      },
      round1: round('ROUND_1', c.timeAllowedS),
      jumpOff: round('JUMP_OFF', c.jumpOffTimeAllowedS),
    };
  });
  return {
    competitionId: c.id,
    class: c.class,
    status: c.status,
    ...toArena(c),
    standings: rank(starters),
  };
}

/** A show-jumping class with its course and standings; null if there is none. */
export async function readJumpingClass(db: Db, competitionId: string) {
  const c = await db.competition.findFirst({
    where: { id: competitionId, discipline: 'SHOW_JUMPING' },
    include: withJumping,
  });
  return c && toJumpingClass(c);
}

/** The final placings of a class, as frozen when it closes: every pair that rode. */
export function jumpingResults(c: JumpingClass): Prisma.JumpingResultCreateManyInput[] {
  return c.standings.flatMap((s) => {
    if (!s.round1) return [];
    const placedBy = s.qualified && s.jumpOff ? s.jumpOff : s.round1;
    const last = s.jumpOff ?? s.round1;
    return [
      {
        competitionId: c.competitionId,
        entryId: s.entry.id,
        position: s.position,
        outcome: last.outcome,
        penalties: placedBy.penalties,
        timeCs: placedBy.time === null ? null : Math.round(placedBy.time * 100),
        jumpOff: s.qualified && s.jumpOff !== null,
      },
    ];
  });
}
