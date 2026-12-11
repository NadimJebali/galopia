import { z } from 'zod';

/** One change in an event's history. */
export const Change = z
  .object({
    id: z.uuid(),
    at: z.iso.datetime(),
    actor: z.object({ id: z.string(), name: z.string() }),
    subject: z.enum([
      'EVENT',
      'COMPETITION',
      'ENTRY',
      'GATE_RECORD',
      'JUMPING_ROUND',
      'RACE_RESULT',
    ]),
    subjectId: z.uuid(),
    action: z.enum(['CREATED', 'UPDATED', 'CORRECTED', 'STARTED', 'CLOSED', 'REOPENED', 'DELETED']),
    /** The values before, as the API showed them; null for a creation. */
    before: z.record(z.string(), z.unknown()).nullable(),
    after: z.record(z.string(), z.unknown()).nullable(),
  })
  .meta({ id: 'Change' });
export type Change = z.infer<typeof Change>;
/** How many changes come at a time. */
export const CHANGES_PAGE = 100;

export const ChangesQuery = z.object({
  /** The last change of the page before (its `next`): the changes older than it. */
  before: z.uuid().optional(),
});
export type ChangesQuery = z.infer<typeof ChangesQuery>;

/** Up to 100 changes, newest first, and where the older ones start (null when there are none). */
export const ChangePage = z
  .object({ items: z.array(Change), next: z.uuid().nullable() })
  .meta({ id: 'ChangePage' });
export type ChangePage = z.infer<typeof ChangePage>;
