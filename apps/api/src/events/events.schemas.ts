import { z } from 'zod';
import { Course } from '../course/course.schemas.js';

const isoDate = z.iso.date(); // YYYY-MM-DD, a day in Tunisia

const Discipline = z.enum(['ENDURANCE', 'SHOW_JUMPING', 'RACING']);
const EventStatus = z.enum(['ENTRIES_OPEN', 'START_LISTS_OUT', 'LIVE', 'FINISHED']);

export const EventsQuery = z.object({
  from: isoDate,
  to: isoDate,
  discipline: Discipline.optional(),
  governorate: z.string().optional(),
  /** One status, or several (repeat the parameter). */
  status: z.union([EventStatus, z.array(EventStatus)]).optional(),
  /** Earliest first (default), or newest first for results. */
  order: z.enum(['asc', 'desc']).optional(),
});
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
    discipline: Discipline,
    level: LocalizedText,
    detail: LocalizedText,
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().nullable(),
    status: EventStatus,
    isSample: z.boolean(),
  })
  .meta({ id: 'Event' });
export type Event = z.infer<typeof Event>;

export const EventList = z.array(Event);

/** One event with its programme: each competition, and the course of each endurance one. */
export const EventDetail = Event.extend({
  description: LocalizedText,
  competitions: z.array(
    z.object({
      id: z.uuid(),
      discipline: Discipline,
      class: z.string(),
      distanceKm: z.number().nullable(),
      startsAt: z.iso.datetime(),
      course: Course.nullable(),
    }),
  ),
}).meta({ id: 'EventDetail' });
export type EventDetail = z.infer<typeof EventDetail>;
