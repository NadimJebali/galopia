import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';

export const GOINGS = ['HEAVY', 'SOFT', 'GOOD_TO_SOFT', 'GOOD', 'GOOD_TO_FIRM', 'FIRM'] as const;
export const SILK_PATTERNS = ['PLAIN', 'HOOP', 'SASH', 'QUARTERS', 'STRIPES'] as const;
export const RACE_OUTCOMES = [
  'FINISHED',
  'PULLED_UP',
  'FELL',
  'UNSEATED',
  'BROUGHT_DOWN',
  'REFUSED',
  'DISQUALIFIED',
  'NON_RUNNER',
] as const;
export const MARGINS = [
  'DEAD_HEAT',
  'NOSE',
  'SHORT_HEAD',
  'HEAD',
  'SHORT_NECK',
  'NECK',
  'LENGTHS',
  'DISTANCE',
] as const;

const colour = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'A colour as #RRGGBB');
export const Silks = z.object({
  colour,
  /** The pattern's colour; none for plain silks. */
  secondColour: colour.nullable(),
  pattern: z.enum(SILK_PATTERNS),
});

const halves = (v: number) => Number.isInteger(v * 2);
const quarters = (v: number) => Number.isInteger(v * 4);

/** The race card: the race's facts, and each runner's details. Every runner entered, once. */
export const RaceCardInput = z
  .object({
    distanceM: z.int().min(400).max(8000).nullable(),
    going: z.enum(GOINGS).nullable(),
    runners: z
      .array(
        z.object({
          entryId: z.uuid(),
          trainer: z.string().trim().min(1).max(100).nullable(),
          /** The starting stall, from 1. */
          draw: z.int().min(1).max(40).nullable(),
          weightKg: z
            .number()
            .min(40)
            .max(80)
            .refine(halves, 'A weight in half kilograms')
            .nullable(),
          rating: z.int().min(0).max(150).nullable(),
          silks: Silks.nullable(),
        }),
      )
      .max(60),
  })
  .meta({ id: 'RaceCardInput' });
export type RaceCardInput = z.infer<typeof RaceCardInput>;

/**
 * A race's result: every runner entered, once. Finishers are listed in the order they crossed the
 * line, each after the first with how far it was behind the one in front.
 */
export const RaceResultInput = z
  .object({
    runners: z
      .array(
        z.object({
          entryId: z.uuid(),
          outcome: z.enum(RACE_OUTCOMES),
          margin: z.enum(MARGINS).optional(),
          /** With margin LENGTHS: in quarters, up to 30. */
          lengths: z.number().min(0.25).max(30).refine(quarters, 'Lengths in quarters').optional(),
          /** In seconds, to the hundredth: the winner's is needed, the others' are optional. */
          time: z.number().positive().max(1200).optional(),
        }),
      )
      .max(60),
  })
  .meta({ id: 'RaceResultInput' });
export type RaceResultInput = z.infer<typeof RaceResultInput>;

export const RunnerResult = z.object({
  /** Finishers only: dead heats share a place. */
  position: z.int().nullable(),
  outcome: z.enum(RACE_OUTCOMES),
  margin: z.enum(MARGINS).nullable(),
  lengths: z.number().nullable(),
  time: z.number().nullable(),
  /** Finishers only: lengths behind the winner, adding up the margins. */
  behind: z.number().nullable(),
});
export type RunnerResult = z.infer<typeof RunnerResult>;

export const Runner = z
  .object({
    entry: z.object({
      id: z.uuid(),
      bib: z.int().nullable(),
      status: z.enum(['ENTERED', 'WITHDRAWN']),
      rider: z.object({ id: z.uuid(), name: LocalizedText }),
      horse: z.object({ id: z.uuid(), name: LocalizedText }),
    }),
    trainer: z.string().nullable(),
    draw: z.int().nullable(),
    weightKg: z.number().nullable(),
    rating: z.int().nullable(),
    silks: Silks.nullable(),
    /** The horse's last four races on Galopia before this one, most recent first. */
    form: z.array(z.string()),
    result: RunnerResult.nullable(),
  })
  .meta({ id: 'Runner' });
export type Runner = z.infer<typeof Runner>;

/** A race as fans see it: its card, and its result once entered (final when closed). */
export const Race = z
  .object({
    competitionId: z.uuid(),
    class: z.string(),
    status: z.enum(['SCHEDULED', 'LIVE', 'CLOSED']),
    startsAt: z.iso.datetime(),
    distanceM: z.int().nullable(),
    going: z.enum(GOINGS).nullable(),
    /** By number before a result; then in the finishing order, those who didn't finish after. */
    runners: z.array(Runner),
  })
  .meta({ id: 'Race' });
export type Race = z.infer<typeof Race>;
