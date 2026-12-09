import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';

export const GATE_RECORD_KINDS = [
  'ARRIVAL',
  'PRESENTATION',
  'HEART_RATE',
  'RESULT',
  'DEPARTURE',
] as const;
export const OUT_REASONS = ['GA', 'ME', 'GA_ME', 'RET', 'FTC', 'OT', 'DSQ'] as const;
const GateKind = z.enum(['CHECKPOINT', 'VET_GATE', 'FINISH']);
const OutReason = z.enum(OUT_REASONS);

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
    /** RESULT. */
    result: z.enum(['PASS', 'OUT']).optional(),
    /** RESULT OUT: the FEI code. */
    reason: OutReason.optional(),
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
] as const;
export type RecordProblem = (typeof RECORD_PROBLEMS)[number];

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
    }),
    /** Null until a horse has passed a gate, and for horses that are out. */
    position: z.int().nullable(),
    state: z.enum(STANDING_STATES),
    reason: OutReason.nullable(),
    outAtGateId: z.uuid().nullable(),
    /** The distance of the last gate passed. */
    distanceKm: z.number(),
    /** Time on the course: from the start or leaving a vet gate, to arriving at the next gate. */
    rideTimeMs: z.int().nullable(),
    averageSpeedKmh: z.number().nullable(),
    /** Behind the leader at the last gate this horse passed; 0 for the leader. */
    gapMs: z.int().nullable(),
    lastHeartRate: z.int().nullable(),
    /** Places gained (positive) or lost since the gate before the last one passed. */
    positionChange: z.int().nullable(),
    /** On hold after passing a vet gate: when the compulsory rest ends. */
    holdUntil: instant,
    gates: z.array(Passage),
  })
  .meta({ id: 'Standing' });
export type Standing = z.infer<typeof Standing>;

export const Standings = z
  .object({
    competitionId: z.uuid(),
    startsAt: z.iso.datetime(),
    heartRateLimit: z.int(),
    gates: z.array(
      z.object({ id: z.uuid(), kind: GateKind, distanceKm: z.number(), loop: z.int() }),
    ),
    standings: z.array(Standing),
    /** When the latest record arrived; null before any. */
    updatedAt: instant,
  })
  .meta({ id: 'Standings' });
export type Standings = z.infer<typeof Standings>;
