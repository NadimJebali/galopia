import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDatabase, testDb } from './support/app.js';
import { smsInbox } from './support/phone.js';
import { minutes, rides, type Row } from './support/ride.js';
import { openStream } from './support/sse.js';

const db = testDb();
const inbox = smsInbox();
let app: INestApplication;
let base: string;
const ride = rides(() => ({ app, db, inbox }));
const streams: { close: () => void }[] = [];

/** The competition's live stream, as a fan's browser opens it. */
async function watch(competitionId: string, lastEventId?: string) {
  const stream = await openStream(`${base}/competitions/${competitionId}/stream`, lastEventId);
  streams.push(stream);
  return stream;
}
const standingsIn = (event: { data: string } | null) =>
  JSON.parse(event!.data) as { status: string; standings: Row[] };
const states = (event: { data: string } | null) =>
  Object.fromEntries(
    standingsIn(event).standings.map((s) => [s.entry.horse.name.en.slice(-1), s.state]),
  );
const ago = (ms: number) => {
  const iso = new Date(Date.now() - ms).toISOString();
  return { officialTime: iso, deviceTime: iso };
};

beforeAll(async () => {
  app = await createTestApp({ sms: inbox.sms });
  await app.listen(0);
  base = `http://localhost:${(app.getHttpServer().address() as AddressInfo).port}`;
});
beforeEach(() => resetDatabase(db));
afterEach(() => streams.splice(0).forEach((s) => s.close()));
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

/** Standings without when they were read, which differs between any two reads. */
const withoutTime = ({ serverTime: _readAt, ...standings }: object & { serverTime?: string }) =>
  standings;

describe('a competition’s live stream', { timeout: 20_000 }, () => {
  it('sends the standings on connect, then each change as a numbered update', async () => {
    const r = await ride();
    const [checkpoint, vetGate] = await Promise.all([
      r.official('CHECKPOINT'),
      r.official('VET_GATE'),
    ]);
    const stream = await watch(r.competitionId);
    expect(stream.contentType).toMatch(/^text\/event-stream/);

    const snapshot = await stream.next();
    expect(snapshot).toMatchObject({ event: 'standings' });
    expect(withoutTime(JSON.parse(snapshot!.data))).toEqual(withoutTime(await r.standings()));

    await checkpoint.record([r.rec('A', 'ARRIVAL', '08:20')]).expect(200);
    const first = await stream.next();
    expect(states(first)).toMatchObject({ A: 'RIDING', B: 'NOT_STARTED' });
    expect(Number(first!.id)).toBeGreaterThan(Number(snapshot!.id));

    const batch = [r.rec('A', 'ARRIVAL', '09:00'), ...r.presented('A', '09:05', 55)];
    await vetGate.record(batch).expect(200);
    const second = await stream.next();
    expect(Number(second!.id)).toBeGreaterThan(Number(first!.id));
    expect(states(second)).toMatchObject({ A: 'ON_HOLD', B: 'NOT_STARTED' });
    expect(withoutTime(standingsIn(second))).toEqual(withoutTime(await r.standings()));

    // The same records sent again change nothing, so nothing is sent.
    await vetGate.record(batch).expect(200);
    expect(await stream.next(800)).toBeNull();
  });

  it('resumes from the last event a client saw, without missing or repeating an update', async () => {
    const r = await ride();
    const checkpoint = await r.official('CHECKPOINT');
    const first = await watch(r.competitionId);
    const seen = await first.next();
    first.close();

    // A record made while the client was away comes as soon as it is back.
    await checkpoint.record([r.rec('A', 'ARRIVAL', '08:20')]).expect(200);
    const back = await watch(r.competitionId, seen!.id!);
    const missed = await back.next();
    expect(Number(missed!.id)).toBeGreaterThan(Number(seen!.id));
    expect(states(missed)).toMatchObject({ A: 'RIDING' });
    back.close();

    // Back again with nothing new since: nothing is sent until something changes.
    const again = await watch(r.competitionId, missed!.id!);
    expect(await again.next(800)).toBeNull();
    await checkpoint.record([r.rec('B', 'ARRIVAL', '08:22')]).expect(200);
    const next = await again.next();
    expect(Number(next!.id)).toBeGreaterThan(Number(missed!.id));
    expect(states(next)).toMatchObject({ A: 'RIDING', B: 'RIDING' });
  });

  it('sends the start, the close, and what the clock changes with no record', async () => {
    const r = await ride({ start: false });
    const stream = await watch(r.competitionId);
    expect(standingsIn(await stream.next()).status).toBe('SCHEDULED');

    await r.start().expect(200);
    expect(standingsIn(await stream.next()).status).toBe('LIVE');
    // Started two hours ago, as if the horses were well into their first loop.
    await db.competition.update({
      where: { id: r.competitionId },
      data: { startedAt: new Date(Date.now() - minutes(120)) },
    });

    // A arrives at the vet gate with two seconds left to be presented; when they're up, it is
    // disqualified for late presentation, and the stream says so unprompted.
    const vetGate = await r.official('VET_GATE');
    await vetGate.record([r.rec('A', 'ARRIVAL', '', ago(minutes(15) - 2_000))]).expect(200);
    expect(states(await stream.next())).toMatchObject({ A: 'ON_HOLD' });
    const late = await stream.next(6_000);
    expect(
      standingsIn(late).standings.find((s) => s.entry.horse.name.en === 'Horse A'),
    ).toMatchObject({ state: 'OUT', reason: 'DSQ_LP' });

    await r.close().expect(200);
    expect(standingsIn(await stream.next()).status).toBe('CLOSED');
  });

  it('answers 404 for a competition that doesn’t exist', async () => {
    const stream = await watch(randomUUID());
    expect(stream.status).toBe(404);
  });
});
