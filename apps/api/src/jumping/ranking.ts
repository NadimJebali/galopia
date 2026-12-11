import type { JumpingRound } from '@galopia/db';
import type { JumpingStanding, RoundView } from './jumping.schemas.js';

/**
 * A round's penalties under FEI Table A (JR 217.1): 4 a fence knocked down, 4 the first
 * disobedience, and one a second commenced over the time allowed. Over twice the time allowed is
 * the time limit (JR 253): eliminated.
 */
export function scoreRound(round: JumpingRound, timeAllowedS: number | null): RoundView {
  const time = round.timeCs === null ? null : round.timeCs / 100;
  const base = {
    reason: round.reason,
    knocked: round.knocked,
    disobediences: round.disobediences,
    time,
    timeFaults: 0,
    penalties: null,
  };
  if (round.outcome !== 'COMPLETED' || round.timeCs === null) {
    return { ...base, outcome: round.outcome };
  }
  const allowed = timeAllowedS === null ? null : timeAllowedS * 100;
  if (allowed !== null && round.timeCs > 2 * allowed) {
    return { ...base, outcome: 'ELIMINATED', reason: 'TIME_LIMIT' };
  }
  const timeFaults =
    allowed !== null && round.timeCs > allowed ? Math.ceil((round.timeCs - allowed) / 100) : 0;
  return {
    ...base,
    outcome: 'COMPLETED',
    timeFaults,
    penalties: 4 * round.knocked.length + 4 * round.disobediences + timeFaults,
  };
}

type Starter = Omit<JumpingStanding, 'position' | 'qualified'>;

const completed = (r: RoundView | null): r is RoundView & { penalties: number; time: number } =>
  r?.outcome === 'COMPLETED' && r.penalties !== null && r.time !== null;

/**
 * Places a class judged under Table A against the clock with one jump-off (FEI JR 220.2.1.2):
 * pairs equal on penalties for first place after round 1 jump off, and are placed by their
 * jump-off penalties then time; eliminated or retired there, they are equal last of the jump-off
 * (JR 245). The others are placed after them by round-1 penalties then time. Equal penalties and
 * time share a place. A pair still to ride, or out of round 1, has no place.
 */
export function rank(starters: Starter[]): JumpingStanding[] {
  const best = Math.min(
    ...starters.flatMap((s) => (completed(s.round1) ? [s.round1.penalties] : [])),
  );
  const tied = starters.filter((s) => completed(s.round1) && s.round1.penalties === best);
  const qualified = new Set(tied.length > 1 ? tied.map((s) => s.entry.id) : []);
  const position = new Map<string, number>();

  /** Places a group in order of penalties then time from `first`, sharing places on ties. */
  const place = (group: { id: string; penalties: number; time: number }[], first: number) => {
    group
      .toSorted((a, b) => a.penalties - b.penalties || a.time - b.time)
      .forEach((x, i, all) => {
        const prev = all[i - 1];
        const at =
          prev && prev.penalties === x.penalties && prev.time === x.time
            ? position.get(prev.id)!
            : first + i;
        position.set(x.id, at);
      });
  };
  const jumpedOff = starters.filter((s) => qualified.has(s.entry.id));
  const clearOfJumpOff = jumpedOff.flatMap((s) =>
    completed(s.jumpOff) ? [{ id: s.entry.id, ...s.jumpOff }] : [],
  );
  place(clearOfJumpOff, 1);
  for (const s of jumpedOff) {
    if (s.jumpOff && !completed(s.jumpOff)) position.set(s.entry.id, clearOfJumpOff.length + 1);
  }
  place(
    starters.flatMap((s) =>
      !qualified.has(s.entry.id) && completed(s.round1) ? [{ id: s.entry.id, ...s.round1 }] : [],
    ),
    qualified.size + 1,
  );

  return starters
    .map((s) => ({
      ...s,
      position: position.get(s.entry.id) ?? null,
      qualified: qualified.has(s.entry.id),
    }))
    .toSorted(
      (a, b) =>
        (a.position ?? Infinity) - (b.position ?? Infinity) ||
        (a.startOrder ?? Infinity) - (b.startOrder ?? Infinity) ||
        (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity),
    );
}
