import type { GateRecordInput, Passage, Standing } from './timing.schemas.js';

type GateKind = 'CHECKPOINT' | 'VET_GATE' | 'FINISH';
type Kind = GateRecordInput['kind'];
type Reason = NonNullable<Standing['reason']>;

export type EngineGate = {
  id: string;
  kind: GateKind;
  distanceKm: number;
  /** The compulsory rest after passing this gate (vet gates only). */
  restMinutes: number;
};
export type EngineEntry = { id: string; bib: number | null };
export type EngineRecord = {
  entryId: string;
  gateId: string;
  kind: Kind;
  officialTime: Date;
  receivedAt: Date;
  /** Typed in by the official rather than tapped. */
  handTyped: boolean;
  heartRate: number | null;
  result: 'PASS' | 'OUT' | null;
  reason: Reason | null;
};
export type EngineStanding = Omit<Standing, 'entry'> & { entryId: string };

type Seen = {
  arrival?: Date;
  /** Every presentation recorded, earliest first; `presentation` is the one that counts. */
  presentations: Date[];
  heartRates: { at: Date; bpm: number }[];
  presentation?: Date;
  heartRate?: number;
  result?: 'PASS' | 'OUT';
  reason?: Reason | null;
  departure?: Date;
  /** The vets' re-inspection of a slow recovery, with the FEI code if it put the horse out. */
  reinspected?: 'PASS' | 'OUT';
  /** The hand-typed times recorded here, as `KIND@ms`. */
  typed: Set<string>;
};

/** The times a passage shows, which an official may have typed by hand. */
const TIMED = ['ARRIVAL', 'PRESENTATION', 'DEPARTURE'] as const;
const iso = (d: Date | undefined) => d?.toISOString() ?? null;
const ms = (from: Date, to: Date) => to.getTime() - from.getTime();

export type EngineRules = {
  /** bpm: a horse presented above it fails to qualify, metabolic (FTQ-ME). */
  heartRateLimit: number;
  /** Minutes from arrival to presentation at a vet gate; later, or not at all: DSQ-LP. */
  presentationMinutes: number;
  /** The same at the final inspection. */
  finalPresentationMinutes: number;
  /** Optional: a loop ridden faster fails to qualify for speed (FTQ-SP). */
  maxSpeedKmh: number | null;
  /** Optional: ride time allowed to finish; beyond it, out of time (FTQ-OT). */
  timeLimitMinutes: number | null;
};

/** Presentations that count at a gate (FEI): two at a vet gate, one at the final inspection. */
const PRESENTATIONS: Record<GateKind, number> = { CHECKPOINT: 0, VET_GATE: 2, FINISH: 1 };
/** A horse that took longer to recover is re-inspected during its hold (FEI 816.6.5). */
const REINSPECTION_AFTER_MS = 10 * 60_000;

/** What a vet gate or the finish made of a horse. */
type Verdict = { pass: true } | { pass: false; out?: Reason | null };

/**
 * The standings of an endurance ride, from its rules, its course and the gate records so far,
 * with the next moment they would change with no new record (a presentation time running out).
 * A pure function: the live page, the final results and notifications all read its output.
 *
 * - At a vet gate or the finish, a horse must be presented within the presentation time of its
 *   arrival, at or under the heart-rate limit, and pass the vets. Presented late, or not at all
 *   once its time is up: disqualified (DSQ-LP). Over the limit with no presentation left (two at
 *   a vet gate, one at the finish) or once its time is up: failed to qualify (FTQ-ME). A loop
 *   faster than the maximum speed: FTQ-SP; a ride time over the limit at the finish: FTQ-OT.
 *   The vets can put a horse out with any FEI code.
 * - After passing a vet gate, a horse rests for its loop's rest time from presentation, and is on
 *   hold until it leaves. It finishes when it passes the vets at the finish.
 * - Ride time is the time since the start, less the rests taken: a late departure counts as
 *   riding. Average speed is distance over ride time; each loop's speed runs from its start (the
 *   start, or the end of the rest before it) to the arrival.
 * - Horses still in the ride rank by distance, then by arrival time at their last gate. The gap
 *   is to the leader's arrival at that same gate. Horses that are out come last, unranked.
 * - When the competition is closed, a horse that started but neither finished nor went out did
 *   not complete (FTC).
 * - When a record of a kind is sent again for a horse at a gate, the latest one counts.
 */
export function computeStandings({
  startedAt,
  now,
  closed,
  rules,
  gates,
  entries,
  records,
}: {
  /** null until the organiser starts the competition. */
  startedAt: Date | null;
  now: Date;
  closed: boolean;
  rules: EngineRules;
  gates: EngineGate[];
  entries: EngineEntry[];
  records: EngineRecord[];
}): { standings: EngineStanding[]; nextChangeAt: Date | null } {
  /** The earliest presentation deadline still to come that a verdict waits on. */
  let nextChange: number | null = null;
  const waitUntil = (deadline: number) => {
    if (nextChange === null || deadline < nextChange) nextChange = deadline;
  };
  const course = gates.toSorted((a, b) => a.distanceKm - b.distanceKm);
  const seen = new Map<string, Map<string, Seen>>(); // entry → gate → what was recorded
  const ordered = records.toSorted(
    (a, b) => ms(b.officialTime, a.officialTime) || ms(b.receivedAt, a.receivedAt),
  );
  for (const r of ordered) {
    const byGate = seen.get(r.entryId) ?? new Map<string, Seen>();
    seen.set(r.entryId, byGate);
    const at = byGate.get(r.gateId) ?? { presentations: [], heartRates: [], typed: new Set() };
    byGate.set(r.gateId, at);
    if (r.handTyped) at.typed.add(`${r.kind}@${r.officialTime.getTime()}`);
    if (r.kind === 'ARRIVAL') at.arrival = r.officialTime;
    if (r.kind === 'PRESENTATION') at.presentations.push(r.officialTime);
    if (r.kind === 'DEPARTURE') at.departure = r.officialTime;
    if (r.kind === 'HEART_RATE' && r.heartRate !== null) {
      at.heartRates.push({ at: r.officialTime, bpm: r.heartRate });
    }
    if (r.kind === 'RESULT' && r.result) [at.result, at.reason] = [r.result, r.reason];
    if (r.kind === 'REINSPECTION' && r.result) {
      at.reinspected = r.result;
      if (r.result === 'OUT') at.reason = r.reason;
    }
  }
  // The presentation that counts is the last one allowed; its heart rate, the latest taken before
  // any presentation beyond the limit.
  const kindOf = new Map(gates.map((g) => [g.id, g.kind]));
  for (const byGate of seen.values()) {
    for (const [gateId, at] of byGate) {
      const allowed = PRESENTATIONS[kindOf.get(gateId) ?? 'CHECKPOINT'];
      at.presentation = at.presentations.slice(0, allowed).at(-1);
      const cut = at.presentations[allowed];
      at.heartRate = at.heartRates.filter((h) => !cut || h.at < cut).at(-1)?.bpm;
    }
  }

  /**
   * A gate's verdict on a horse that arrived there, given its loop speed and ride time to that
   * arrival; `movedOn` if it reached a later gate.
   */
  const judge = (
    gate: EngineGate,
    at: Seen,
    {
      movedOn,
      loopSpeedKmh,
      rideTimeMs,
    }: { movedOn: boolean; loopSpeedKmh: number | null; rideTimeMs: number | null },
  ): Verdict => {
    if (gate.kind === 'CHECKPOINT') return { pass: true };
    if (at.result === 'OUT' || at.reinspected === 'OUT') {
      return { pass: false, out: at.reason ?? null };
    }
    if (rules.maxSpeedKmh !== null && loopSpeedKmh !== null && loopSpeedKmh > rules.maxSpeedKmh) {
      return { pass: false, out: 'FTQ_SP' };
    }
    if (
      gate.kind === 'FINISH' &&
      rules.timeLimitMinutes !== null &&
      rideTimeMs !== null &&
      rideTimeMs > rules.timeLimitMinutes * 60_000
    ) {
      return { pass: false, out: 'FTQ_OT' };
    }
    const window =
      gate.kind === 'FINISH' ? rules.finalPresentationMinutes : rules.presentationMinutes;
    const deadline = at.arrival!.getTime() + window * 60_000;
    const timeUp = now.getTime() > deadline;
    if (!timeUp && !movedOn) waitUntil(deadline + 1);
    if (!at.presentation) return timeUp ? { pass: false, out: 'DSQ_LP' } : { pass: false };
    if (at.presentation.getTime() > deadline) return { pass: false, out: 'DSQ_LP' };
    if (at.heartRate !== undefined && at.heartRate > rules.heartRateLimit) {
      // No presentation left (or the time is up): it fails; otherwise it may come back.
      const last = at.presentations.length >= PRESENTATIONS[gate.kind];
      return last || timeUp ? { pass: false, out: 'FTQ_ME' } : { pass: false };
    }
    return at.result === 'PASS' || movedOn ? { pass: true } : { pass: false };
  };
  const restEnd = (gate: EngineGate, at: Seen) =>
    gate.kind === 'VET_GATE' && at.presentation
      ? new Date(at.presentation.getTime() + gate.restMinutes * 60_000)
      : at.arrival!;

  // Each gate's arrival order, for places gained or lost between gates.
  const arrivalOrder = new Map(
    course.map((g) => [
      g.id,
      entries
        .flatMap((e) => {
          const arrival = seen.get(e.id)?.get(g.id)?.arrival;
          return arrival ? [{ id: e.id, arrival }] : [];
        })
        .sort((a, b) => ms(b.arrival, a.arrival))
        .map((a) => a.id),
    ]),
  );
  const placeAt = (gateId: string, entryId: string) =>
    arrivalOrder.get(gateId)!.indexOf(entryId) + 1;

  const rows = entries.map((entry) => {
    const byGate = seen.get(entry.id) ?? new Map<string, Seen>();
    const arrived = course.filter((g) => byGate.get(g.id)?.arrival);
    // At each arrival: the ride time so far (rests taken left out) and this loop's speed so far.
    const measures = new Map<string, { rideTimeMs: number | null; loopSpeedKmh: number | null }>();
    let rests = 0;
    let loopStart: Date | null = startedAt;
    let loopFromKm = 0;
    for (const g of arrived) {
      const at = byGate.get(g.id)!;
      const loopMs = loopStart ? ms(loopStart, at.arrival!) : 0;
      measures.set(g.id, {
        rideTimeMs: startedAt ? ms(startedAt, at.arrival!) - rests : null,
        loopSpeedKmh: loopMs > 0 ? (g.distanceKm - loopFromKm) / (loopMs / 3_600_000) : null,
      });
      if (g.kind === 'VET_GATE') {
        if (at.presentation) rests += g.restMinutes * 60_000;
        loopStart = restEnd(g, at);
        loopFromKm = g.distanceKm;
      }
    }
    const verdicts = arrived.map((g, i) =>
      judge(g, byGate.get(g.id)!, { movedOn: i < arrived.length - 1, ...measures.get(g.id)! }),
    );
    const outIndex = verdicts.findIndex((v) => !v.pass && v.out !== undefined);
    // Nothing after the gate where a horse went out counts.
    const passed = outIndex === -1 ? arrived : arrived.slice(0, outIndex + 1);
    const last = passed.at(-1);
    const lastSeen = last && byGate.get(last.id)!;
    const lastVerdict = verdicts[passed.length - 1];
    const started = startedAt !== null && now >= startedAt;

    let out: { gate: EngineGate; reason: Reason | null } | undefined;
    if (outIndex !== -1) {
      const v = verdicts[outIndex] as { out: Reason | null };
      out = { gate: arrived[outIndex]!, reason: v.out };
    }
    const finished = !out && last?.kind === 'FINISH' && lastVerdict?.pass === true;
    if (closed && !out && !finished && last) out = { gate: last, reason: 'FTQ_FTC' };
    const passedVetGate = last?.kind === 'VET_GATE' && lastVerdict?.pass === true;
    const onHold =
      !out &&
      !finished &&
      last !== undefined &&
      last.kind !== 'CHECKPOINT' &&
      (!lastVerdict?.pass || !lastSeen!.departure);
    const state: Standing['state'] = out
      ? 'OUT'
      : finished
        ? 'FINISHED'
        : !started || !last
          ? 'NOT_STARTED'
          : onHold
            ? 'ON_HOLD'
            : 'RIDING';
    const holdUntil =
      onHold && passedVetGate && lastSeen!.presentation ? restEnd(last!, lastSeen!) : undefined;

    const rideTimeMs = last ? measures.get(last.id)!.rideTimeMs : null;
    const distanceKm = last?.distanceKm ?? 0;
    const heartRates = passed.flatMap((g) => byGate.get(g.id)!.heartRate ?? []);
    const previous = passed.at(-2);

    const passages: Passage[] = course.flatMap((g) => {
      const at = byGate.get(g.id);
      if (!at) return [];
      const recoveryMs = at.arrival && at.presentation ? ms(at.arrival, at.presentation) : null;
      return [
        {
          gateId: g.id,
          arrival: iso(at.arrival),
          presentation: iso(at.presentation),
          heartRate: at.heartRate ?? null,
          recoveryMs,
          presentations: at.presentations.length,
          result: at.result ?? null,
          reason: at.reason ?? null,
          departure: iso(at.departure),
          reinspected: at.reinspected ?? null,
          handTyped: TIMED.filter((kind) => {
            const time = {
              ARRIVAL: at.arrival,
              PRESENTATION: at.presentation,
              DEPARTURE: at.departure,
            }[kind];
            return time && at.typed.has(`${kind}@${time.getTime()}`);
          }),
          reinspection:
            g.kind === 'VET_GATE' && recoveryMs !== null && recoveryMs > REINSPECTION_AFTER_MS,
          speedKmh: passed.includes(g) ? (measures.get(g.id)?.loopSpeedKmh ?? null) : null,
        },
      ];
    });

    return {
      entry,
      lastGateId: last?.id,
      lastArrival: lastSeen?.arrival,
      standing: {
        entryId: entry.id,
        position: null as number | null,
        state,
        reason: out?.reason ?? null,
        outAtGateId: out?.gate.id ?? null,
        distanceKm,
        rideTimeMs,
        averageSpeedKmh:
          rideTimeMs && rideTimeMs > 0 ? distanceKm / (rideTimeMs / 3_600_000) : null,
        gapMs: null as number | null,
        lastHeartRate: heartRates.at(-1) ?? null,
        positionChange:
          !out && last && previous
            ? placeAt(previous.id, entry.id) - placeAt(last.id, entry.id)
            : null,
        holdUntil: iso(holdUntil),
        gates: passages,
      },
    };
  });

  const byBib = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity);
  const ranked = rows
    .filter((r) => !['OUT', 'NOT_STARTED'].includes(r.standing.state) && r.lastArrival)
    .sort(
      (a, b) =>
        b.standing.distanceKm - a.standing.distanceKm ||
        ms(b.lastArrival!, a.lastArrival!) ||
        byBib(a, b),
    );
  const waiting = rows.filter((r) => r.standing.state === 'NOT_STARTED').sort(byBib);
  const out = rows
    .filter((r) => r.standing.state === 'OUT')
    .sort((a, b) => b.standing.distanceKm - a.standing.distanceKm || byBib(a, b));

  const leader = ranked[0];
  ranked.forEach((r, i) => {
    r.standing.position = i + 1;
    const leaderThere = leader && seen.get(leader.entry.id)?.get(r.lastGateId!)?.arrival;
    r.standing.gapMs = leaderThere ? ms(leaderThere, r.lastArrival!) : null;
  });
  return {
    standings: [...ranked, ...waiting, ...out].map((r) => r.standing),
    nextChangeAt: nextChange === null ? null : new Date(nextChange),
  };
}
