import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';
import { OutReason } from '../timing/timing.schemas.js';

/** Notifications shown at a time. */
export const NOTIFICATIONS_PAGE = 30;
/** Kept per account: the latest 200, none older than 90 days. */
export const NOTIFICATIONS_KEPT = 200;
export const NOTIFICATIONS_DAYS = 90;

export const NOTIFICATION_KINDS = [
  'GATE_PASSED',
  'OUT',
  'FINISHED',
  'RESULTS',
  'RESULTS_CORRECTED',
] as const;

/** One horse or rider of the reader's in a competition's results. */
export const Placing = z
  .object({
    entryId: z.uuid(),
    horse: LocalizedText,
    rider: LocalizedText,
    /** Null for those not placed: out, retired, eliminated. */
    position: z.int().nullable(),
  })
  .meta({ id: 'Placing' });
export type Placing = z.infer<typeof Placing>;

export const Notification = z
  .object({
    id: z.uuid(),
    kind: z.enum(NOTIFICATION_KINDS),
    createdAt: z.iso.datetime(),
    /** Read when shown before; new ones stay unread until the list is opened again. */
    read: z.boolean(),
    event: z.object({ id: z.uuid(), slug: z.string(), name: LocalizedText }),
    competition: z.object({
      id: z.uuid(),
      class: z.string(),
      discipline: z.enum(['ENDURANCE', 'SHOW_JUMPING', 'RACING']),
    }),
    /** A horse's moment: the entry, its horse and its rider. */
    entryId: z.uuid().nullable(),
    horse: z.object({ id: z.uuid(), name: LocalizedText }).nullable(),
    rider: z.object({ id: z.uuid(), name: LocalizedText }).nullable(),
    gate: z
      .object({ kind: z.enum(['CHECKPOINT', 'VET_GATE', 'FINISH']), distanceKm: z.number() })
      .nullable(),
    reason: OutReason.nullable(),
    /** Where a horse stood on finishing. */
    position: z.int().nullable(),
    /** Results: the reader's horses and riders in them, best placed first. */
    placings: z.array(Placing),
  })
  .meta({ id: 'Notification' });
export type Notification = z.infer<typeof Notification>;

export const NotificationPage = z
  .object({
    items: z.array(Notification),
    unread: z.int(),
    /** Where older notifications start; null when there are none. */
    next: z.uuid().nullable(),
  })
  .meta({ id: 'NotificationPage' });

export const NotificationsQuery = z.object({ before: z.uuid().optional() });
export type NotificationsQuery = z.infer<typeof NotificationsQuery>;

export const UnreadCount = z.object({ count: z.int() }).meta({ id: 'UnreadCount' });

export const ReadInput = z
  .object({
    /** The newest notification shown: it and everything before it are read. */
    upTo: z.iso.datetime(),
  })
  .meta({ id: 'ReadInput' });
export type ReadInput = z.infer<typeof ReadInput>;

export const NotificationSettings = z
  .object({
    gatePassed: z.boolean(),
    out: z.boolean(),
    finished: z.boolean(),
    results: z.boolean(),
  })
  .meta({ id: 'NotificationSettings' });
export type NotificationSettings = z.infer<typeof NotificationSettings>;
