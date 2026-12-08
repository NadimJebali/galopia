import { z } from 'zod';

const isoDate = z.iso.date(); // YYYY-MM-DD, a day in Tunisia

export const EventsQuery = z.object({ from: isoDate, to: isoDate });
export type EventsQuery = z.infer<typeof EventsQuery>;

const LocalizedText = z
  .object({ en: z.string(), fr: z.string(), ar: z.string() })
  .meta({ id: 'LocalizedText' });

export const Event = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    name: LocalizedText,
    venue: LocalizedText,
    governorate: z.string(),
    discipline: z.enum(['ENDURANCE', 'SHOW_JUMPING', 'RACING']),
    level: LocalizedText,
    detail: LocalizedText,
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().nullable(),
    status: z.enum(['ENTRIES_OPEN', 'START_LISTS_OUT', 'LIVE', 'FINISHED']),
    isSample: z.boolean(),
  })
  .meta({ id: 'Event' });
export type Event = z.infer<typeof Event>;

export const EventList = z.array(Event);
