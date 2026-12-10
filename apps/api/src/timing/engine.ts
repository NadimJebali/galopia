import type { Passage, Standing } from './timing.schemas.js';

type GateKind = 'CHECKPOINT' | 'VET_GATE' | 'FINISH';
type Kind = 'ARRIVAL' | 'PRESENTATION' | 'HEART_RATE' | 'RESULT' | 'DEPARTURE';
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
  heartRate: number | null;
  result: 'PASS' | 'OUT' | null;
  reason: Reason | null;
};
export type EngineStanding = Omit<Standing, 'entry'> & { entryId: string };

type Seen = {
  arrival?: Date;
  presentation?: Date;
  heartRate?: number;
  result?: 'PASS' | 'OUT';
  reason?: Reason | null;
  departure?: Date;
};

const iso = (d: Date | undefined) => d?.toISOString() ?? null;
const ms = (from: Date, to: Date) => to.getTime() - from.getTime();

export type EngineRules = {
  /** bpm: a horse presented above it is out (metabolic) once its time to present is up. */
  heartRateLimit: number;
  /** Minutes from arrival to presentation; a horse presented later, or not at all, is out. */
  presentationMinutes: number;
};

/** What a vet gate or the finish made of a horse. */
type Verdict = { pass: true } | { pass: false; out?: Reason | null };

/**
 * The standings of an endurance ride, from its rules, its course and the gate records so far.
 * A pure function: the live page, the final results and notifications all read its output.
 *
 * - At a vet gate or the finish, a horse must be presented within the presentation time of its
 *   arrival, at or under the heart-rate limit (the latest presentation counts), and pass the
 *   vets. Presented late, or not at all once its time is up: out, over time (OT). Over the limit
 *   once its time is up: out, metabolic (ME). The vets can put it out with any reason.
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
}): EngineStanding[] {
  const course = gates.toSorted((a, b) => a.distanceKm - b.distanceKm);
  const seen = new Map<string, Map<string, Seen>>(); // entry → gate → what was recorded
  const ordered = records.toSorted(
    (a, b) => ms(b.officialTime, a.officialTime) || ms(b.receivedAt, a.receivedAt),
  );
  for (const r of ordered) {
    const byGate = seen.get(r.entryId) ?? new Map<string, Seen>();
    seen.set(r.entryId, byGate);
    const at = byGate.get(r.gateId) ?? {};
    byGate.set(r.gateId, at);
    if (r.kind === 'ARRIVAL') at.arrival = r.officialTime;
    if (r.kind === 'PRESENTATION') at.presentation = r.officialTime;
    if (r.kind === 'DEPARTURE') at.departure = r.officialTime;
    if (r.kind === 'HEART_RATE' && r.heartRate !== null) at.heartRate = r.heartRate;
    if (r.kind === 'RESULT' && r.result) [at.result, at.reason] = [r.result, r.reason];
  }

  /** A gate's verdict on a horse that arrived there; `movedOn` if it reached a later gate. */
  const judge = (gate: EngineGate, at: Seen, movedOn: boolean): Verdict => {
    if (gate.kind === 'CHECKPOINT') return { pass: true };
    if (at.result === 'OUT') return { pass: false, out: at.reason ?? null };
    const deadline = at.arrival!.getTime() + rules.presentationMinutes * 60_000;
    const timeUp = now.getTime() > deadline;
    if (!at.presentation) return timeUp ? { pass: false, out: 'OT' } : { pass: false };
    if (at.presentation.getTime() > deadline) return { pass: false, out: 'OT' };
    if (at.heartRate !== undefined && at.heartRate > rules.heartRateLimit) {
      return timeUp ? { pass: false, out: 'ME' } : { pass: false };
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
    const verdicts = arrived.map((g, i) => judge(g, byGate.get(g.id)!, i < arrived.length - 1));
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
    if (closed && !out && !finished && last) out = { gate: last, reason: 'FTC' };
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

    // Ride time: since the start, less the rests taken at the vet gates before the last arrival.
    const rests = passed
      .slice(0, -1)
      .filter((g) => g.kind === 'VET_GATE' && byGate.get(g.id)!.presentation)
      .reduce((sum, g) => sum + g.restMinutes * 60_000, 0);
    const rideTimeMs = startedAt && lastSeen ? ms(startedAt, lastSeen.arrival!) - rests : null;
    const distanceKm = last?.distanceKm ?? 0;
    const heartRates = passed.flatMap((g) => byGate.get(g.id)!.heartRate ?? []);
    const previous = passed.at(-2);

    const passages: Passage[] = course.flatMap((g) => {
      const at = byGate.get(g.id);
      if (!at) return [];
      const i = passed.indexOf(g);
      const before = passed[i - 1];
      const loopStart =
        i === -1 ? null : before ? restEnd(before, byGate.get(before.id)!) : startedAt;
      const loopMs = loopStart && at.arrival ? ms(loopStart, at.arrival) : 0;
      return [
        {
          gateId: g.id,
          arrival: iso(at.arrival),
          presentation: iso(at.presentation),
          heartRate: at.heartRate ?? null,
          recoveryMs: at.arrival && at.presentation ? ms(at.arrival, at.presentation) : null,
          result: at.result ?? null,
          reason: at.reason ?? null,
          departure: iso(at.departure),
          speedKmh:
            loopMs > 0 ? (g.distanceKm - (before?.distanceKm ?? 0)) / (loopMs / 3_600_000) : null,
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
  return [...ranked, ...waiting, ...out].map((r) => r.standing);
}
