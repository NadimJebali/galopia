import { z } from 'zod';
import { Entry } from '../entries/entries.schemas.js';
import { LocalizedText } from '../localized-text.js';

const GateKind = z.enum(['CHECKPOINT', 'VET_GATE', 'FINISH']);

export const OfficialInvite = z
  .object({
    /** +216 and 8 digits, the number the official will sign in with. */
    phoneNumber: z.string().regex(/^\+216\d{8}$/),
    gateId: z.uuid(),
  })
  .meta({ id: 'OfficialInvite' });
export type OfficialInvite = z.infer<typeof OfficialInvite>;

export const Official = z
  .object({
    id: z.uuid(),
    phoneNumber: z.string(),
    /** The account's name, once the invitation is accepted. */
    name: z.string().nullable(),
    status: z.enum(['INVITED', 'ACCEPTED']),
  })
  .meta({ id: 'Official' });
export type Official = z.infer<typeof Official>;

/** Every gate of a competition in course order, with its officials. */
export const CompetitionOfficials = z
  .object({
    gates: z.array(
      z.object({
        id: z.uuid(),
        kind: GateKind,
        distanceKm: z.number(),
        loop: z.int(),
        /** Whether an official has accepted to record here. */
        covered: z.boolean(),
        officials: z.array(Official),
      }),
    ),
  })
  .meta({ id: 'CompetitionOfficials' });
export type CompetitionOfficials = z.infer<typeof CompetitionOfficials>;

const EventRef = z.object({ slug: z.string(), name: LocalizedText });
const CompetitionRef = z.object({
  id: z.uuid(),
  class: z.string(),
  distanceKm: z.number().nullable(),
  startsAt: z.iso.datetime(),
});
const GateRef = z.object({ id: z.uuid(), kind: GateKind, distanceKm: z.number() });

/** An invitation to, or an accepted place at, a gate. */
export const Assignment = z
  .object({
    id: z.uuid(),
    status: z.enum(['INVITED', 'ACCEPTED']),
    event: EventRef,
    competition: CompetitionRef,
    gate: GateRef,
  })
  .meta({ id: 'Assignment' });
export type Assignment = z.infer<typeof Assignment>;
export const AssignmentList = z.array(Assignment).meta({ id: 'AssignmentList' });

/** The gate an official records at, with the horses expected there. */
export const OfficialGate = z
  .object({ event: EventRef, competition: CompetitionRef, gate: GateRef, entries: z.array(Entry) })
  .meta({ id: 'OfficialGate' });
export type OfficialGate = z.infer<typeof OfficialGate>;
