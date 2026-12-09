import { z } from 'zod';

const km = z.number().positive().max(200);

export const CourseInput = z
  .object({
    /** In order. Send a loop's id to keep it (and its vet gate's identity) when editing. */
    loops: z
      .array(
        z.object({ id: z.uuid().optional(), distanceKm: km, restMinutes: z.int().min(0).max(120) }),
      )
      .min(1)
      .max(12),
    /** Points between vet gates where officials note who passed. */
    checkpoints: z.array(z.object({ id: z.uuid().optional(), distanceKm: km })).max(30),
    rules: z.object({
      heartRateLimit: z.int().min(40).max(80),
      /** Minutes from arrival to presentation at a vet gate. */
      presentationMinutes: z.int().min(5).max(60),
      /** The same at the final inspection (FEI: 20). */
      finalPresentationMinutes: z.int().min(5).max(60).default(20),
      /** Optional: a loop ridden faster fails to qualify (FTQ-SP). */
      maxSpeedKmh: z.number().min(8).max(40).nullable().default(null),
      /** Optional: the ride time allowed to finish, rests excluded (FTQ-OT beyond it). */
      timeLimitMinutes: z.int().min(30).max(1440).nullable().default(null),
    }),
  })
  .meta({ id: 'CourseInput' });
export type CourseInput = z.infer<typeof CourseInput>;

const Rules = z.object({
  heartRateLimit: z.int(),
  presentationMinutes: z.int(),
  finalPresentationMinutes: z.int(),
  maxSpeedKmh: z.number().nullable(),
  timeLimitMinutes: z.int().nullable(),
});

export const Course = z
  .object({
    competitionId: z.uuid(),
    distanceKm: z.number().nullable(),
    rules: Rules,
    /** What a new competition starts from: the FEI Endurance Rules (1 January 2026). */
    defaults: Rules.extend({ restMinutes: z.int() }),
    loops: z.array(
      z.object({
        id: z.uuid(),
        number: z.int(),
        distanceKm: z.number(),
        fromKm: z.number(),
        toKm: z.number(),
        restMinutes: z.int(),
      }),
    ),
    /** Every gate in course order, with the loop it lies on. */
    gates: z.array(
      z.object({
        id: z.uuid(),
        kind: z.enum(['CHECKPOINT', 'VET_GATE', 'FINISH']),
        distanceKm: z.number(),
        loop: z.int(),
      }),
    ),
  })
  .meta({ id: 'Course' });
export type Course = z.infer<typeof Course>;
