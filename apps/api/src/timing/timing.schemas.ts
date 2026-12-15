import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';

export const GATE_RECORD_KINDS = [
  'ARRIVAL',
  'PRESENTATION',
  'HEART_RATE',
  'RESULT',
  'REINSPECTION',
  'DEPARTURE',
] as const;
/** FEI result codes (Annex 3): FTQ with its reason, RET, DSQ with its sub-reason. */
export const OUT_REASONS = [
  'FTQ_GA',
  'FTQ_ME',
  'FTQ_GA_ME',
  'FTQ_MI',
  'FTQ_SI_MUSCU',
  'FTQ_SI_META',
  'FTQ_CI',
  'FTQ_SP',
  'FTQ_OT',
  'FTQ_FTC',
  'RET',
  'DSQ_LP',
  'DSQ_HA',
  'DSQ_HYPO',
  'DSQ_UW',
  'DSQ_HNP',
] as const;
const GateKind = z.enum(['CHECKPOINT', 'VET_GATE', 'FINISH']);
export const OutReason = z.enum(OUT_REASONS);

/** One record as an official's phone sends it. */
export const GateRecordInput = z
  .object({
    /** Made on the phone: sending the same record again stores it once. */
    id: z.uuid(),
    entryId: z.uuid(),
    kind: z.enum(GATE_RECORD_KINDS),
    officialTime: z.iso.datetime(),
    deviceTime: z.iso.datetime(),
    /** Official minus device time, as last measured against the server. */
    clockOffsetMs: z.int().min(-86_400_000).max(86_400_000),
    handTyped: z.boolean().default(false),
    /** HEART_RATE, in bpm. */
    heartRate: z.int().min(20).max(250).optional(),
    /** RESULT and REINSPECTION. */
    result: z.enum(['PASS', 'OUT']).optional(),
    /** RESULT or REINSPECTION OUT: the FEI code. */
    reason: OutReason.optional(),
    /**
     * A correction: the id of the record it replaces, which must be the official's own, of the
     * same horse and kind, and not already corrected. The old record is kept.
     */
    supersedes: z.uuid().optional(),
    /** A correction that cancels the record it supersedes. */
    void: z.boolean().optional(),
    /** Why the correction was made. */
    note: z.string().trim().max(200).optional(),
  })
  .meta({ id: 'GateRecordInput' });
export type GateRecordInput = z.infer<typeof GateRecordInput>;

export const GateRecordBatch = z
  .object({ records: z.array(GateRecordInput).min(1).max(500) })
  .meta({ id: 'GateRecordBatch' });
export type GateRecordBatch = z.infer<typeof GateRecordBatch>;

export const RECORD_PROBLEMS = [
  'idTaken', // the id is already a different record
  'entryUnknown', // not an entry of this competition
  'entryWithdrawn',
  'kindNotAtGate', // e.g. a heart rate at a checkpoint
  'heartRateMissing',
  'resultMissing',
  'reasonMissing',
  'presentationLimit', // a third presentation at a vet gate, or a second at the final inspection
  'supersededUnknown', // the corrected record isn't one of this official's records at this gate
  'alreadySuperseded', // the corrected record has already been corrected: correct the latest
  'correctionMismatch', // a correction must keep its record's horse and kind
  'voidOnlyCorrections', // only a correction can be void
] as const;
export type RecordProblem = (typeof RECORD_PROBLEMS)[number];

/** A stored gate record, with the corrections around it. */
export const GateRecordView = z
  .object({
    id: z.uuid(),
    gateId: z.uuid(),
    entryId: z.uuid(),
    kind: z.enum(GATE_RECORD_KINDS),
    officialTime: z.iso.datetime(),
    handTyped: z.boolean(),
    heartRate: z.int().nullable(),
    result: z.enum(['PASS', 'OUT']).nullable(),
    reason: OutReason.nullable(),
    void: z.boolean(),
    note: z.string().nullable(),
    /** The record this one corrects. */
    supersedesId: z.uuid().nullable(),
    /** The correction that replaced this record: it no longer counts. */
    supersededById: z.uuid().nullable(),
    recordedBy: z.object({ id: z.string(), name: z.string() }),
    receivedAt: z.iso.datetime(),
  })
  .meta({ id: 'GateRecord' });
export type GateRecordView = z.infer<typeof GateRecordView>;
export const GateRecordList = z.array(GateRecordView);

/** A closed competition, for an admin to find and reopen. */
export const ClosedCompetition = z
  .object({
    id: z.uuid(),
    eventId: z.uuid(),
    event: LocalizedText,
    class: z.string(),
    distanceKm: z.number().nullable(),
    closedAt: z.iso.datetime(),
  })
  .meta({ id: 'ClosedCompetition' });
export type ClosedCompetition = z.infer<typeof ClosedCompetition>;
export const ClosedCompetitionList = z.array(ClosedCompetition);

/** An organiser's correction of a record: what changes, the rest is kept. */
export const CorrectionInput = z
  .object({
    officialTime: z.iso.datetime().optional(),
    heartRate: z.int().min(20).max(250).optional(),
    result: z.enum(['PASS', 'OUT']).optional(),
    reason: OutReason.optional(),
    /** Cancels the record: nothing of it counts. */
    void: z.boolean().optional(),
    note: z.string().trim().max(200).optional(),
  })
  .meta({ id: 'CorrectionInput' });
export type CorrectionInput = z.infer<typeof CorrectionInput>;

export const GateRecordReceipt = z
  .object({
    results: z.array(
      z.object({
        id: z.uuid(),
        status: z.enum(['stored', 'duplicate', 'rejected']),
        problem: z.enum(RECORD_PROBLEMS).optional(),
      }),
    ),
    /** For the phone to measure its clock offset. */
    serverTime: z.iso.datetime(),
  })
  .meta({ id: 'GateRecordReceipt' });
export type GateRecordReceipt = z.infer<typeof GateRecordReceipt>;

const instant = z.iso.datetime().nullable();

/** What happened to one horse at one gate. */
export const Passage = z
  .object({
    gateId: z.uuid(),
    arrival: instant,
    presentation: instant,
    heartRate: z.int().nullable(),
    /** From arrival to presentation. */
    recoveryMs: z.int().nullable(),
    result: z.enum(['PASS', 'OUT']).nullable(),
    reason: OutReason.nullable(),
    departure: instant,
    /** How the re-inspection of a slow recovery went; null until the vets record it. */
    reinspected: z.enum(['PASS', 'OUT']).nullable(),
    /** The times shown here that the official typed by hand rather than tapped. */
    handTyped: z.array(z.enum(['ARRIVAL', 'PRESENTATION', 'DEPARTURE'])),
    /** How many times the horse was presented here; the FEI allows two at a vet gate, one at the finish. */
    presentations: z.int(),
    /** Took more than 10 minutes to recover at a vet gate: the vets re-inspect it in the hold. */
    reinspection: z.boolean(),
    /**
     * Average speed on this loop so far: from the loop's start (the start, or the end of the rest
     * before it) to this arrival. At a vet gate or the finish, that is the loop speed.
     */
    speedKmh: z.number().nullable(),
  })
  .meta({ id: 'Passage' });
export type Passage = z.infer<typeof Passage>;

export const STANDING_STATES = ['NOT_STARTED', 'RIDING', 'ON_HOLD', 'FINISHED', 'OUT'] as const;

export const Standing = z
  .object({
    entry: z.object({
      id: z.uuid(),
      bib: z.int().nullable(),
      rider: z.object({ id: z.uuid(), name: LocalizedText }),
      horse: z.object({ id: z.uuid(), name: LocalizedText }),
      /** The stable (club) named on the entry, which gives the rider's colour on the course. */
      clubId: z.uuid().nullable(),
    }),
    /** Null until a horse reaches a gate, and for horses that are out or didn't start. */
    position: z.int().nullable(),
    state: z.enum(STANDING_STATES),
    reason: OutReason.nullable(),
    outAtGateId: z.uuid().nullable(),
    /** The distance of the last gate passed. */
    distanceKm: z.number(),
    /** From the start to the arrival at the last gate, less the compulsory rests taken. */
    rideTimeMs: z.int().nullable(),
    averageSpeedKmh: z.number().nullable(),
    /** Behind the leader at the last gate this horse passed; 0 for the leader. */
    gapMs: z.int().nullable(),
    lastHeartRate: z.int().nullable(),
    /** Places gained (positive) or lost since the gate before the last one passed. */
    positionChange: z.int().nullable(),
    /** On hold after passing a vet gate: when the compulsory rest ends (from presentation). */
    holdUntil: instant,
    gates: z.array(Passage),
  })
  .meta({ id: 'Standing' });
export type Standing = z.infer<typeof Standing>;

export const CompetitionStatus = z.enum(['SCHEDULED', 'LIVE', 'CLOSED']);

/** A competition's state, as the organiser starts and closes it. */
export const CompetitionState = z
  .object({
    id: z.uuid(),
    status: CompetitionStatus,
    startedAt: instant,
    closedAt: instant,
  })
  .meta({ id: 'CompetitionState' });
export type CompetitionState = z.infer<typeof CompetitionState>;

export const Standings = z
  .object({
    competitionId: z.uuid(),
    /** Closed: the standings are the final results. */
    status: CompetitionStatus,
    startsAt: z.iso.datetime(),
    startedAt: instant,
    closedAt: instant,
    heartRateLimit: z.int(),
    presentationMinutes: z.int(),
    /** Minutes to present at the final inspection. */
    finalPresentationMinutes: z.int(),
    /**
     * When these standings were read. A page estimates where horses are from it until its own
     * clock takes over, so the estimate drawn on the server and in the browser is the same.
     */
    serverTime: z.iso.datetime(),
    gates: z.array(
      z.object({
        id: z.uuid(),
        kind: GateKind,
        distanceKm: z.number(),
        loop: z.int(),
        /** Compulsory rest after this gate, timed from the presentation that counts. */
        restMinutes: z.int(),
      }),
    ),
    standings: z.array(Standing),
    /** When the latest record arrived; null before any. */
    updatedAt: instant,
  })
  .meta({ id: 'Standings' });
export type Standings = z.infer<typeof Standings>;
