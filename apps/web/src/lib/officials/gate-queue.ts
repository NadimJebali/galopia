import { useEffect, useSyncExternalStore } from 'react';
import type { GateRecordInput, GateRecordReceipt, Passage } from '@/lib/api/client';
import { tunisDay } from '@/lib/dates';

/**
 * What an official's phone keeps for a gate, so they can work with no signal: every record is
 * saved here first and sent when there is a connection. Kept in localStorage, which survives a
 * reload or a restart of the phone.
 */

/** A record as kept on the phone; `sentAt` (server time) once the server has it. */
export type QueuedRecord = GateRecordInput & { sentAt?: number };
type Problem = NonNullable<GateRecordReceipt['results'][number]['problem']>;
export type GateStore = {
  queue: QueuedRecord[];
  /** Records the server refused in the last sync, to show beside their horse. */
  refused: { entryId: string; problem: Problem }[];
};
/** The phone's clock against the server's: official time is this phone's time plus the offset. */
export type Clock = { offsetMs: number; syncedAt: string | null };

const CHANGED = 'galopia-officials-store';
const CLOCK_KEY = 'galopia.officials.clock';
export const gateKey = (competitionId: string, gateId: string) =>
  `galopia.officials.gate.${competitionId}.${gateId}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGED));
}
const subscribe = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  window.addEventListener('storage', changed); // other tabs
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener('storage', changed);
  };
};

/** A stored value, kept current; the fallback while rendering on the server. */
export function useStored<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
  // The raw string is the snapshot, so a parse happens only when it changes.
  return parse(raw, fallback);
}
const parsed = new Map<string, unknown>();
function parse<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  if (!parsed.has(raw)) {
    if (parsed.size > 50) parsed.clear();
    parsed.set(raw, JSON.parse(raw));
  }
  return parsed.get(raw) as T;
}

export const NO_STORE: GateStore = { queue: [], refused: [] };
export const NO_CLOCK: Clock = { offsetMs: 0, syncedAt: null };
export const useGateStore = (key: string) => useStored(key, NO_STORE);
export const useClock = () => useStored(CLOCK_KEY, NO_CLOCK);

/**
 * Whether the phone's stored records have been read. They can't be while the page is rendered on
 * the server, nor until it comes to life in the browser: till then the queue only looks empty.
 */
const noChanges = () => () => {};
export const useStoreRead = () =>
  useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );

/**
 * The newest of what the server just rendered and what the phone kept from before. A page reloaded
 * with no signal comes from the offline cache, so its own data can be hours old.
 */
export function useLatest<T extends { renderedAt: string }>(key: string, fresh: T): T {
  const kept = useStored<T | null>(`${key}.latest`, null);
  const newer = kept !== null && kept.renderedAt > fresh.renderedAt;
  useEffect(() => {
    if (!newer) write(`${key}.latest`, fresh);
    // Only a newer render replaces what is kept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fresh.renderedAt, newer]);
  return newer ? kept : fresh;
}

/** Saves records on the phone, at once. */
export function keep(key: string, records: GateRecordInput[]) {
  const store = read(key, NO_STORE);
  write(key, {
    queue: [...store.queue, ...records],
    refused: store.refused.filter((f) => !records.some((r) => r.entryId === f.entryId)),
  });
}

/** Forgets records the server has that the gate's latest state (from `renderedAt`) includes. */
export function settle(key: string, renderedAt: string) {
  const store = read(key, NO_STORE);
  const at = Date.parse(renderedAt);
  const queue = store.queue.filter((r) => r.sentAt === undefined || r.sentAt > at);
  if (queue.length !== store.queue.length) write(key, { ...store, queue });
}

/** The time of a record made now, or at a time the official typed (hh:mm[:ss], Tunisia's time). */
export function timeOf(clock: Clock, typed?: string) {
  const device = Date.now();
  const official = device + clock.offsetMs;
  const at = typed
    ? Date.parse(
        `${tunisDay(new Date(official))}T${typed.length === 5 ? `${typed}:00` : typed}+01:00`,
      )
    : official;
  return {
    officialTime: new Date(at).toISOString(),
    deviceTime: new Date(device).toISOString(),
    clockOffsetMs: clock.offsetMs,
    handTyped: !!typed,
  };
}

type Send = (
  records: GateRecordInput[],
) => Promise<{ results: GateRecordReceipt['results']; serverTime: string } | 'failed'>;
type Ask = () => Promise<{ serverTime: string }>;

/**
 * Sends what is waiting, in batches, and measures the phone's clock against the server's on the
 * way. One sync at a time per gate; a sync asked for during one runs once it ends. Any failure
 * (no signal, server down) leaves everything waiting for the next try.
 */
const running = new Map<string, { again: boolean }>();
export async function sync(key: string, send: Send, ask: Ask) {
  const run = running.get(key);
  if (run) return void (run.again = true);
  const state = { again: true };
  running.set(key, state);
  try {
    while (state.again) {
      state.again = false;
      const waiting = read(key, NO_STORE)
        .queue.filter((r) => r.sentAt === undefined)
        .slice(0, 500)
        .map((r): GateRecordInput => {
          const record = { ...r };
          delete record.sentAt;
          return record;
        });
      const before = Date.now();
      const reply = await (waiting.length ? send(waiting) : ask()).catch(() => 'failed' as const);
      const after = Date.now();
      if (reply === 'failed') return;
      const server = Date.parse(reply.serverTime);
      write(CLOCK_KEY, {
        offsetMs: Math.round(server - (before + after) / 2),
        syncedAt: reply.serverTime,
      } satisfies Clock);
      if (!('results' in reply)) continue;
      const outcome = new Map(reply.results.map((r) => [r.id, r]));
      const store = read(key, NO_STORE);
      write(key, {
        queue: store.queue.flatMap((r) => {
          const o = outcome.get(r.id);
          if (!o) return [r];
          return o.status === 'rejected' ? [] : [{ ...r, sentAt: server }];
        }),
        refused: reply.results.flatMap((o) => {
          const r = waiting.find((w) => w.id === o.id);
          return o.status === 'rejected' && r && o.problem
            ? [{ entryId: r.entryId, problem: o.problem }]
            : [];
        }),
      } satisfies GateStore);
      if (waiting.length === 500) state.again = true;
    }
  } finally {
    running.delete(key);
  }
}

const TIMED = { ARRIVAL: 'arrival', PRESENTATION: 'presentation', DEPARTURE: 'departure' } as const;

/** One of the official's own records at a gate, as the server or the phone has it. */
export type OwnRecord = Pick<
  GateRecordInput,
  | 'id'
  | 'kind'
  | 'officialTime'
  | 'handTyped'
  | 'heartRate'
  | 'result'
  | 'reason'
  | 'supersedes'
  | 'void'
>;

/**
 * The official's records of one horse here that count, to correct them: the server's (as of the
 * latest render), with the phone's on top, less those corrected since or removed.
 */
export function currentRecords(server: OwnRecord[], queued: QueuedRecord[]): OwnRecord[] {
  const all = [...server.filter((s) => !queued.some((q) => q.id === s.id)), ...queued];
  const corrected = new Set(all.flatMap((r) => (r.supersedes ? [r.supersedes] : [])));
  return all
    .filter((r) => !corrected.has(r.id) && !r.void)
    .toSorted((a, b) => a.officialTime.localeCompare(b.officialTime));
}

/** FEI: a horse that takes over ten minutes to recover is re-inspected before it leaves. */
const REINSPECTION_AFTER_MS = 10 * 60_000;

/**
 * A horse's passage at the gate as the server last had it, with the phone's records on top;
 * `vetGate` for a vet gate, where a slow recovery means a re-inspection.
 */
export function withQueued(
  passage: Passage | null,
  gateId: string,
  records: QueuedRecord[],
  vetGate = false,
): Passage | null {
  if (!records.length) return passage;
  const p: Passage = passage
    ? { ...passage, handTyped: [...passage.handTyped] }
    : {
        gateId,
        arrival: null,
        presentation: null,
        heartRate: null,
        recoveryMs: null,
        result: null,
        reason: null,
        departure: null,
        reinspected: null,
        handTyped: [],
        presentations: 0,
        reinspection: false,
        speedKmh: null,
      };
  const apply = (r: QueuedRecord) => {
    if (r.kind === 'HEART_RATE') p.heartRate = r.heartRate ?? null;
    else if (r.kind === 'RESULT') [p.result, p.reason] = [r.result ?? null, r.reason ?? null];
    else if (r.kind === 'REINSPECTION') {
      p.reinspected = r.result ?? null;
      if (r.result === 'OUT') p.reason = r.reason ?? null;
    } else {
      p[TIMED[r.kind]] = r.officialTime;
      if (r.kind === 'PRESENTATION' && !r.supersedes) p.presentations += 1;
      p.handTyped = p.handTyped.filter((k) => k !== r.kind);
      if (r.handTyped) p.handTyped.push(r.kind);
    }
  };
  /** A removed record: what it said no longer stands (near enough until the server says). */
  const remove = (r: QueuedRecord) => {
    if (r.kind === 'HEART_RATE') p.heartRate = null;
    else if (r.kind === 'RESULT') [p.result, p.reason] = [null, null];
    else if (r.kind === 'REINSPECTION') p.reinspected = null;
    else {
      if (r.kind === 'PRESENTATION') p.presentations = Math.max(0, p.presentations - 1);
      if (r.kind !== 'PRESENTATION' || !p.presentations) p[TIMED[r.kind]] = null;
      p.handTyped = p.handTyped.filter((k) => k !== r.kind);
    }
  };
  const corrected = new Set(records.flatMap((r) => (r.supersedes ? [r.supersedes] : [])));
  // New records in time order, less those corrected since; then the latest corrections.
  for (const r of records.toSorted((a, b) => a.officialTime.localeCompare(b.officialTime))) {
    if (!r.supersedes && !corrected.has(r.id)) apply(r);
  }
  for (const r of records) {
    if (r.supersedes && !corrected.has(r.id)) (r.void ? remove : apply)(r);
  }
  p.recoveryMs =
    p.arrival && p.presentation ? Date.parse(p.presentation) - Date.parse(p.arrival) : null;
  p.reinspection = vetGate && p.recoveryMs !== null && p.recoveryMs > REINSPECTION_AFTER_MS;
  return p;
}
