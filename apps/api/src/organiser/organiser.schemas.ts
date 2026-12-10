import { z } from 'zod';
import { Governorate } from '../events/governorates.js';

const Discipline = z.enum(['ENDURANCE', 'SHOW_JUMPING', 'RACING']);
const isoDate = z.iso.date(); // YYYY-MM-DD, a day in Tunisia
/** A date and time in Tunisia, as a datetime-local field gives it. */
const tunisLocal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Use YYYY-MM-DDTHH:mm, Tunisia time');

const text = (max: number) => z.string().trim().min(1).max(max);
/** Shown in the calendar, so it must exist in every language. */
const RequiredText = z.object({ en: text(120), fr: text(120), ar: text(120) });
const LongText = z.object({
  en: z.string().trim().max(2000),
  fr: z.string().trim().max(2000),
  ar: z.string().trim().max(2000),
});

export const CompetitionInput = z.object({
  /** Present for a competition that already exists; it is updated, not replaced. */
  id: z.uuid().optional(),
  discipline: Discipline,
  class: text(60),
  distanceKm: z.number().positive().max(400).nullish(),
  startsAt: tunisLocal,
});

export const EventInput = z
  .object({
    name: RequiredText,
    venue: RequiredText,
    governorate: Governorate,
    startDate: isoDate,
    endDate: isoDate,
    description: LongText,
    competitions: z.array(CompetitionInput).min(1).max(30),
  })
  .refine((e) => e.endDate >= e.startDate, {
    path: ['endDate'],
    message: 'The event cannot end before it starts',
  })
  .refine(
    (e) =>
      e.competitions.every(
        (c) => c.startsAt.slice(0, 10) >= e.startDate && c.startsAt.slice(0, 10) <= e.endDate,
      ),
    { path: ['competitions'], message: 'Every competition must start during the event' },
  )
  .meta({ id: 'EventInput' });
export type EventInput = z.infer<typeof EventInput>;

export const OrganiserEvent = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    name: RequiredText,
    venue: RequiredText,
    governorate: Governorate,
    startDate: isoDate,
    endDate: isoDate,
    description: LongText,
    status: z.enum(['ENTRIES_OPEN', 'START_LISTS_OUT', 'LIVE', 'FINISHED']),
    competitions: z.array(
      z.object({
        id: z.uuid(),
        discipline: Discipline,
        class: z.string(),
        distanceKm: z.number().nullable(),
        startsAt: tunisLocal,
        /** Scheduled, live, or closed with final results. */
        status: z.enum(['SCHEDULED', 'LIVE', 'CLOSED']),
      }),
    ),
  })
  .meta({ id: 'OrganiserEvent' });
export type OrganiserEvent = z.infer<typeof OrganiserEvent>;
export const OrganiserEventList = z.array(OrganiserEvent);
