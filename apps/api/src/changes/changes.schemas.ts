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
export const ChangeList = z.array(Change);
