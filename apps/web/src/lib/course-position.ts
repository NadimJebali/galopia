import type { Standing, Standings } from '@/lib/api/client';

/** Assumed for a horse on course with no speed yet, when nobody in the field has one either. */
const DEFAULT_SPEED_KMH = 15;
/** An estimate stops this short of the next gate: only an official puts a horse at a gate. */
const SHORT_OF_GATE_KM = 0.5;

/**
 * Where a horse is on the course, in km from the start. Horses on hold, finished or out are
 * where they were last recorded. A horse riding is estimated from its last loop speed since it
 * left its last gate (or since the start), and never past the next gate.
 */
export function positionKm(standing: Standing, standings: Standings, now: number | null): number {
  const recorded = standing.distanceKm;
  const riding =
    standing.state === 'RIDING' ||
    (standing.state === 'NOT_STARTED' && standings.status === 'LIVE');
  if (!riding || now === null) return recorded;

  const last = standing.gates.findLast((p) => p.arrival);
  const since = last ? (last.departure ?? last.arrival) : standings.startedAt;
  if (!since) return recorded;
  const speed = last?.speedKmh ?? standing.averageSpeedKmh ?? fieldSpeed(standings);
  const next = standings.gates.find((g) => g.distanceKm > recorded + 0.01);
  const limit = next ? next.distanceKm - SHORT_OF_GATE_KM : recorded;
  const ridden = (speed * Math.max(0, now - Date.parse(since))) / 3_600_000;
  return Math.max(recorded, Math.min(limit, recorded + ridden));
}

/** The field's median average speed, for a horse that has none yet. */
function fieldSpeed(standings: Standings): number {
  const speeds = standings.standings
    .flatMap((s) => (s.averageSpeedKmh ? [s.averageSpeedKmh] : []))
    .sort((a, b) => a - b);
  return speeds.length ? speeds[Math.floor(speeds.length / 2)]! : DEFAULT_SPEED_KMH;
}
