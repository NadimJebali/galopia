import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';

export const FENCE_TYPES = ['VERTICAL', 'OXER', 'TRIPLE_BAR', 'WATER'] as const;
export const OUTCOMES = ['COMPLETED', 'ELIMINATED', 'RETIRED', 'WITHDRAWN'] as const;
export const ELIMINATION_REASONS = [
  'FALL',
  'SECOND_DISOBEDIENCE',
  'TIME_LIMIT', // over twice the time allowed (FEI JR 253)
  'WRONG_COURSE',
  'OTHER',
] as const;

const metres = z.number().min(0).max(200);

export const FenceInput = z.object({
  /** Present for a fence that already exists: it keeps its identity (knocked fences point to it). */
  id: z.uuid().optional(),
  number: z.string().trim().min(1).max(4),
  type: z.enum(FENCE_TYPES),
  inJumpOff: z.boolean(),
  /** On the plan, in metres from the arena's top left corner; null until placed. */
  x: metres.nullish(),
  y: metres.nullish(),
  angle: z.int().min(-360).max(360).default(0),
});

/** A show-jumping class's course: fences in the order they are jumped. */
export const ArenaInput = z
  .object({
    timeAllowedS: z.int().min(20).max(300).nullable(),
    jumpOffTimeAllowedS: z.int().min(20).max(300).nullable(),
    arenaLengthM: z.int().min(20).max(200),
    arenaWidthM: z.int().min(20).max(200),
    fences: z.array(FenceInput).max(30),
  })
  .meta({ id: 'ArenaInput' });
export type ArenaInput = z.infer<typeof ArenaInput>;

export const Fence = z.object({
  id: z.uuid(),
  number: z.string(),
  type: z.enum(FENCE_TYPES),
  inJumpOff: z.boolean(),
  x: z.number().nullable(),
  y: z.number().nullable(),
  angle: z.int(),
});
export type Fence = z.infer<typeof Fence>;

export const Arena = z
  .object({
    timeAllowedS: z.int().nullable(),
    jumpOffTimeAllowedS: z.int().nullable(),
    arena: z.object({ lengthM: z.int(), widthM: z.int() }),
    fences: z.array(Fence),
  })
  .meta({ id: 'Arena' });
export type Arena = z.infer<typeof Arena>;

export const StartOrderInput = z
  .object({ entryIds: z.array(z.uuid()).max(300) })
  .meta({ id: 'StartOrderInput' });
export type StartOrderInput = z.infer<typeof StartOrderInput>;

/** One round as the organiser enters it. Penalties are worked out from it (FEI JR 217.1). */
export const RoundInput = z
  .discriminatedUnion('outcome', [
    z.object({
      outcome: z.literal('COMPLETED'),
      /** The fences knocked down, by id. */
      knocked: z.array(z.uuid()).max(30),
      /** A second one eliminates: enter it as ELIMINATED, SECOND_DISOBEDIENCE. */
      disobediences: z.int().min(0).max(1),
      /** In seconds, to the hundredth. */
      time: z.number().positive().max(600),
    }),
    z.object({ outcome: z.literal('ELIMINATED'), reason: z.enum(ELIMINATION_REASONS) }),
    z.object({ outcome: z.literal('RETIRED') }),
    z.object({ outcome: z.literal('WITHDRAWN') }),
  ])
  .meta({ id: 'RoundInput' });
export type RoundInput = z.infer<typeof RoundInput>;

export const RoundView = z
  .object({
    outcome: z.enum(OUTCOMES),
    reason: z.enum(ELIMINATION_REASONS).nullable(),
    knocked: z.array(z.uuid()),
    disobediences: z.int(),
    time: z.number().nullable(),
    timeFaults: z.int(),
    /** Null unless completed. */
    penalties: z.int().nullable(),
  })
  .meta({ id: 'JumpingRound' });
export type RoundView = z.infer<typeof RoundView>;

export const JumpingStanding = z
  .object({
    /** Null while still to ride (or jump off), and for a pair eliminated, retired or withdrawn. */
    position: z.int().nullable(),
    startOrder: z.int().nullable(),
    /** In the jump-off: equal on penalties for first place after round 1. */
    qualified: z.boolean(),
    entry: z.object({
      id: z.uuid(),
      bib: z.int().nullable(),
      rider: z.object({ id: z.uuid(), name: LocalizedText }),
      horse: z.object({ id: z.uuid(), name: LocalizedText }),
    }),
    round1: RoundView.nullable(),
    jumpOff: RoundView.nullable(),
  })
  .meta({ id: 'JumpingStanding' });
export type JumpingStanding = z.infer<typeof JumpingStanding>;

/** A show-jumping class as fans see it: its course and how the class stands. */
export const JumpingClass = Arena.extend({
  competitionId: z.uuid(),
  class: z.string(),
  status: z.enum(['SCHEDULED', 'LIVE', 'CLOSED']),
  /** Placed first, then by start order. */
  standings: z.array(JumpingStanding),
}).meta({ id: 'JumpingClass' });
export type JumpingClass = z.infer<typeof JumpingClass>;
