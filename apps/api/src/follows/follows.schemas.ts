import { z } from 'zod';
import { Event } from '../events/events.schemas.js';
import { LocalizedText } from '../localized-text.js';
import { HorseSummary, RiderSummary } from '../profiles/profiles.schemas.js';

/** How many events, horses and riders one account can follow. */
export const FOLLOW_LIMIT = 500;

export const FollowKind = z.enum(['event', 'horse', 'rider']);
export type FollowKind = z.infer<typeof FollowKind>;

export const FollowState = z.object({ following: z.boolean() }).meta({ id: 'FollowState' });
export type FollowState = z.infer<typeof FollowState>;

/** Everything an account follows: events upcoming soonest first, then finished, newest first. */
export const Following = z
  .object({
    events: z.array(Event),
    horses: z.array(HorseSummary),
    riders: z.array(RiderSummary),
  })
  .meta({ id: 'Following' });
export type Following = z.infer<typeof Following>;

/** An event on the calendar of what an account follows, with why it is there. */
export const FollowedEvent = Event.extend({
  because: z.object({
    /** The event itself is followed. */
    event: z.boolean(),
    /** Followed horses and riders entered in it. */
    horses: z.array(LocalizedText),
    riders: z.array(LocalizedText),
  }),
}).meta({ id: 'FollowedEvent' });
export type FollowedEvent = z.infer<typeof FollowedEvent>;
export const FollowedEventList = z.array(FollowedEvent);
