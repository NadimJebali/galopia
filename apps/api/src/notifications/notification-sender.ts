import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { NotificationKind, Prisma } from '@galopia/db';
import type { Subscription } from 'rxjs';
import { DatabaseService } from '../database/database.service.js';
import { LiveStandings } from '../timing/live-standings.js';
import { readStandings } from '../timing/standings.js';
import { NOTIFICATIONS_DAYS, NOTIFICATIONS_KEPT, type Placing } from './notifications.schemas.js';

/** A moment of a horse's ride that its followers hear about once. */
type Moment = {
  entryId: string;
  horseId: string;
  riderId: string;
  /** What makes it the same moment again: the kind, and for a vet gate which one. */
  key: string;
  kind: 'GATE_PASSED' | 'OUT' | 'FINISHED';
  gateId: string | null;
  reason: Prisma.NotificationCreateManyInput['reason'];
  position: number | null;
};

type Check = { running: Promise<void> | null; again: boolean; timer: NodeJS.Timeout | null };

/** The settings switch that lets each kind through. */
const SWITCH = {
  GATE_PASSED: 'gatePassed',
  OUT: 'out',
  FINISHED: 'finished',
  RESULTS: 'results',
  RESULTS_CORRECTED: 'results',
} as const satisfies Record<NotificationKind, string>;

type Settings = Partial<Record<(typeof SWITCH)[NotificationKind], boolean>> | null;
const wants = (settings: Settings, kind: NotificationKind) => settings?.[SWITCH[kind]] ?? true;

/**
 * Sends notifications as competitions change: a horse's moments (passed a vet gate, out,
 * finished) to the followers of the horse or its rider, and results on closing to the followers
 * of the event and of those in them. It looks after every change, and on the clock too when a
 * presentation time may run out, whether or not anyone watches the ride.
 */
@Injectable()
export class NotificationSender implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationSender.name);
  private readonly checks = new Map<string, Check>();
  private subscription: Subscription | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly live: LiveStandings,
  ) {}

  onApplicationBootstrap() {
    this.subscription = this.live.changes.subscribe((id) => void this.check(id));
    void this.resume();
  }

  /**
   * Watches again the clocks of rides under way when the app started. In the background: the
   * app starts even if the database can't be reached yet.
   */
  private async resume() {
    try {
      const rides = await this.db.client.competition.findMany({
        where: { status: 'LIVE', discipline: 'ENDURANCE' },
        select: { id: true },
      });
      for (const { id } of rides) void this.check(id);
    } catch (err) {
      this.logger.error('Rides under way could not be resumed', err);
    }
  }

  /** On shutdown: no new checks, and those under way finish before the database closes. */
  async onModuleDestroy() {
    this.subscription?.unsubscribe();
    await this.settle();
  }

  /**
   * Stops waiting on clocks and waits until no check is under way, so nothing is written after:
   * for tests, before they empty the database.
   */
  async settle() {
    for (;;) {
      for (const [id, check] of this.checks) {
        if (check.timer) clearTimeout(check.timer);
        check.timer = null;
        if (!check.running) this.checks.delete(id);
      }
      const running = [...this.checks.values()].map((check) => check.running);
      if (!running.length) return;
      await Promise.all(running);
    }
  }

  /** Sends what is new for a competition, one check at a time per competition. */
  check(competitionId: string): Promise<void> {
    let check = this.checks.get(competitionId);
    if (!check) {
      check = { running: null, again: false, timer: null };
      this.checks.set(competitionId, check);
    }
    if (check.running) {
      check.again = true;
      return check.running;
    }
    const current = check;
    current.running = (async () => {
      do {
        current.again = false;
        try {
          await this.send(competitionId, current);
        } catch (err) {
          this.logger.error(`Notifications for competition ${competitionId} failed`, err);
        }
      } while (current.again);
    })().finally(() => {
      current.running = null;
      if (!current.timer) this.checks.delete(competitionId);
    });
    return current.running;
  }

  private async send(competitionId: string, check: Check) {
    if (check.timer) clearTimeout(check.timer);
    check.timer = null;
    const competition = await this.db.client.competition.findUnique({
      where: { id: competitionId },
      select: { status: true, discipline: true, eventId: true },
    });
    if (!competition || competition.status === 'SCHEDULED') return;
    if (competition.discipline === 'ENDURANCE') {
      const nextChangeAt = await this.moments(competitionId);
      if (nextChangeAt) {
        const wait = Math.max(0, nextChangeAt.getTime() - Date.now());
        check.timer = setTimeout(() => {
          check.timer = null;
          void this.check(competitionId);
        }, wait);
        check.timer.unref();
      }
    }
    if (competition.status === 'CLOSED') await this.results(competitionId, competition.eventId);
  }

  /** Sends the horses' new moments; returns when the clock alone may make another. */
  private async moments(competitionId: string): Promise<Date | null> {
    const found = await readStandings(this.db, competitionId);
    if (!found) return null;
    const { standings, nextChangeAt } = found;
    const vetGates = new Set(standings.gates.filter((g) => g.kind === 'VET_GATE').map((g) => g.id));
    const finish = standings.gates.find((g) => g.kind === 'FINISH')?.id ?? null;
    const moments = standings.standings.flatMap((s) => {
      const of = (kind: Moment['kind'], key: string, more: Partial<Moment> = {}): Moment => ({
        entryId: s.entry.id,
        horseId: s.entry.horse.id,
        riderId: s.entry.rider.id,
        kind,
        key,
        gateId: null,
        reason: null,
        position: null,
        ...more,
      });
      const list = s.gates
        // Passed once the vets are done with it: a slow recovery is re-inspected first.
        .filter(
          (p) =>
            vetGates.has(p.gateId) &&
            p.result === 'PASS' &&
            (!p.reinspection || p.reinspected === 'PASS'),
        )
        .map((p) => of('GATE_PASSED', `GATE_PASSED:${p.gateId}`, { gateId: p.gateId }));
      if (s.state === 'FINISHED') {
        list.push(of('FINISHED', 'FINISHED', { gateId: finish, position: s.position }));
      }
      // Horses still riding at the close are out (FTQ-FTC): the results tell of them.
      if (s.state === 'OUT' && s.reason !== 'FTQ_FTC') {
        list.push(of('OUT', 'OUT', { gateId: s.outAtGateId, reason: s.reason }));
      }
      return list;
    });

    const known = await this.db.client.horseMoment.findMany({
      where: { competitionId },
      select: { entryId: true, key: true },
    });
    const sent = new Set(known.map((m) => `${m.entryId} ${m.key}`));
    const candidates = moments.filter((m) => !sent.has(`${m.entryId} ${m.key}`));
    if (!candidates.length) return nextChangeAt;
    // Claimed in the database, so a moment is sent once however many checks see it.
    const claimed = await this.db.client.horseMoment.createManyAndReturn({
      data: candidates.map((m) => ({ competitionId, entryId: m.entryId, key: m.key })),
      skipDuplicates: true,
      select: { entryId: true, key: true },
    });
    const fresh = new Set(claimed.map((m) => `${m.entryId} ${m.key}`));
    const news = candidates.filter((m) => fresh.has(`${m.entryId} ${m.key}`));
    if (!news.length) return nextChangeAt;

    const follows = await this.db.client.follow.findMany({
      where: {
        OR: [
          { horseId: { in: news.map((m) => m.horseId) } },
          { riderId: { in: news.map((m) => m.riderId) } },
        ],
      },
      select: {
        userId: true,
        horseId: true,
        riderId: true,
        user: { select: { notificationSettings: true } },
      },
    });
    const createdAt = new Date();
    const data = news.flatMap((m) => {
      const readers = new Map(
        follows
          .filter((f) => f.horseId === m.horseId || f.riderId === m.riderId)
          .map((f) => [f.userId, f.user.notificationSettings] as const),
      );
      return [...readers]
        .filter(([, settings]) => wants(settings, m.kind))
        .map(([userId]) => ({
          userId,
          kind: m.kind,
          competitionId,
          entryId: m.entryId,
          gateId: m.gateId,
          reason: m.reason,
          position: m.position,
          createdAt,
        }));
    });
    await this.deliver(data);
    return nextChangeAt;
  }

  /** On closing, the results, once per close: a close after a reopening corrects them. */
  private async results(competitionId: string, eventId: string) {
    const claimed = await this.db.client.$queryRaw<{ before: Date | null }[]>`
      WITH before AS (
        SELECT "resultsNotifiedAt" AS at FROM "Competition" WHERE id = ${competitionId}::uuid FOR UPDATE
      )
      UPDATE "Competition" c SET "resultsNotifiedAt" = c."closedAt" FROM before
      WHERE c.id = ${competitionId}::uuid AND c.status = 'CLOSED'
        AND c."resultsNotifiedAt" IS DISTINCT FROM c."closedAt"
      RETURNING before.at AS before`;
    if (!claimed.length) return;
    const kind: NotificationKind = claimed[0]!.before ? 'RESULTS_CORRECTED' : 'RESULTS';

    const where = { competitionId };
    const select = {
      entryId: true,
      position: true,
      entry: {
        select: {
          horseId: true,
          riderId: true,
          horse: { select: { name: true } },
          rider: { select: { name: true } },
        },
      },
    } as const;
    const results = [
      ...(await this.db.client.enduranceResult.findMany({ where, select })),
      ...(await this.db.client.jumpingResult.findMany({ where, select })),
      ...(await this.db.client.raceResult.findMany({ where, select })),
    ].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity));
    const follows = await this.db.client.follow.findMany({
      where: {
        OR: [
          { eventId },
          { horseId: { in: results.map((r) => r.entry.horseId) } },
          { riderId: { in: results.map((r) => r.entry.riderId) } },
        ],
      },
      select: {
        userId: true,
        horseId: true,
        riderId: true,
        user: { select: { notificationSettings: true } },
      },
    });
    const readers = new Map<string, { settings: Settings; follows: typeof follows }>();
    for (const f of follows) {
      const reader = readers.get(f.userId) ?? {
        settings: f.user.notificationSettings,
        follows: [],
      };
      reader.follows.push(f);
      readers.set(f.userId, reader);
    }
    const createdAt = new Date();
    const data = [...readers]
      .filter(([, reader]) => wants(reader.settings, kind))
      .map(([userId, reader]) => {
        const placings: Placing[] = results
          .filter((r) =>
            reader.follows.some(
              (f) => f.horseId === r.entry.horseId || f.riderId === r.entry.riderId,
            ),
          )
          .map((r) => ({
            entryId: r.entryId,
            horse: r.entry.horse.name as Placing['horse'],
            rider: r.entry.rider.name as Placing['rider'],
            position: r.position,
          }));
        return { userId, kind, competitionId, placings, createdAt };
      });
    await this.deliver(data);
  }

  /** Stores notifications, then keeps each reader's latest 200 of the last 90 days. */
  private async deliver(data: Prisma.NotificationCreateManyInput[]) {
    if (!data.length) return;
    await this.db.client.notification.createMany({ data });
    const users = [...new Set(data.map((n) => n.userId))];
    await this.db.client.$executeRaw`
      DELETE FROM "Notification" n
      WHERE n."userId" = ANY(${users}::text[])
        AND (n."createdAt" < now() - make_interval(days => ${NOTIFICATIONS_DAYS})
          OR n.id IN (
            SELECT id FROM (
              SELECT id, row_number() OVER (
                PARTITION BY "userId" ORDER BY "createdAt" DESC, id DESC
              ) AS rank
              FROM "Notification" WHERE "userId" = ANY(${users}::text[])
            ) ranked
            WHERE rank > ${NOTIFICATIONS_KEPT}
          ))`;
  }
}
