import type { LocalizedText, Prisma } from '@galopia/db';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { EventsQuery } from '../events/events.schemas.js';
import { EventsService, toEvent, withWinner } from '../events/events.service.js';
import { horseForSummary, toHorseSummary } from '../profiles/horses.service.js';
import { riderForSummary, riderSummaries } from '../profiles/riders.service.js';
import {
  FOLLOW_LIMIT,
  type FollowedEvent,
  type FollowKind,
  type Following,
  type FollowState,
} from './follows.schemas.js';

const COLUMN = { event: 'eventId', horse: 'horseId', rider: 'riderId' } as const;
const target = (userId: string, kind: FollowKind, id: string) => ({
  userId,
  [COLUMN[kind]]: id,
});

@Injectable()
export class FollowsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
  ) {}

  async state(userId: string, kind: FollowKind, id: string): Promise<FollowState> {
    const found = await this.db.client.follow.findFirst({ where: target(userId, kind, id) });
    return { following: found !== null };
  }

  /** Follows an event, horse or rider; following it again changes nothing. */
  async follow(userId: string, kind: FollowKind, id: string): Promise<FollowState> {
    return this.db.client.$transaction(async (tx) => {
      const exists = await {
        event: () => tx.event.count({ where: { id } }),
        horse: () => tx.horse.count({ where: { id } }),
        rider: () => tx.rider.count({ where: { id } }),
      }[kind]();
      if (!exists) throw new NotFoundException(`No such ${kind}`);
      // One follow at a time per account, so the limit holds.
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const where = target(userId, kind, id);
      if (await tx.follow.findFirst({ where })) return { following: true };
      if ((await tx.follow.count({ where: { userId } })) >= FOLLOW_LIMIT) {
        throw new ConflictException(
          `You follow ${FOLLOW_LIMIT} events, horses and riders already: unfollow some first`,
        );
      }
      await tx.follow.create({ data: where });
      return { following: true };
    });
  }

  async unfollow(userId: string, kind: FollowKind, id: string): Promise<void> {
    await this.db.client.follow.deleteMany({ where: target(userId, kind, id) });
  }

  async list(userId: string): Promise<Following> {
    const follows = await this.db.client.follow.findMany({
      where: { userId },
      include: {
        event: { include: withWinner },
        horse: { include: horseForSummary },
        rider: { include: riderForSummary },
      },
    });
    const events = follows.flatMap((f) => (f.event ? [f.event] : []));
    const time = (e: { startsAt: Date }) => e.startsAt.getTime();
    const upcoming = events
      .filter((e) => e.status !== 'FINISHED')
      .sort((a, b) => time(a) - time(b));
    const finished = events
      .filter((e) => e.status === 'FINISHED')
      .sort((a, b) => time(b) - time(a));
    const byName = <T extends { nameKey: string }>(a: T, b: T) =>
      a.nameKey.localeCompare(b.nameKey);
    const horses = follows.flatMap((f) => (f.horse ? [f.horse] : [])).sort(byName);
    const next = await this.nextRides(horses.map((h) => h.id));
    return {
      events: [...upcoming, ...finished].map(toEvent),
      horses: horses.map((h) => ({ ...toHorseSummary(h), next: next.get(h.id) ?? null })),
      riders: await riderSummaries(
        this.db.client,
        follows.flatMap((f) => (f.rider ? [f.rider] : [])).sort(byName),
      ),
    };
  }

  /** Where each horse rides next: its soonest entry in a competition not yet over. */
  private async nextRides(horseIds: string[]) {
    const entries = await this.db.client.entry.findMany({
      where: {
        horseId: { in: horseIds },
        status: 'ENTERED',
        competition: { status: { not: 'CLOSED' }, event: { status: { not: 'FINISHED' } } },
      },
      select: {
        horseId: true,
        competition: {
          select: { startsAt: true, event: { select: { slug: true, name: true } } },
        },
      },
      orderBy: { competition: { startsAt: 'asc' } },
    });
    const next = new Map<string, { slug: string; name: LocalizedText; startsAt: string }>();
    for (const { horseId, competition: c } of entries) {
      if (next.has(horseId)) continue;
      next.set(horseId, {
        slug: c.event.slug,
        name: c.event.name as LocalizedText,
        startsAt: c.startsAt.toISOString(),
      });
    }
    return next;
  }

  /**
   * The calendar of what an account follows: the events it follows, and those where a horse
   * or rider it follows is entered (and not withdrawn), each with why it is there.
   */
  async calendar(userId: string, query: EventsQuery): Promise<FollowedEvent[]> {
    const follows = await this.db.client.follow.findMany({ where: { userId } });
    const ids = (column: 'eventId' | 'horseId' | 'riderId') =>
      follows.flatMap((f) => (f[column] ? [f[column]] : []));
    const [eventIds, horseIds, riderIds] = [ids('eventId'), ids('horseId'), ids('riderId')];
    const entered = {
      status: 'ENTERED',
      OR: [{ horseId: { in: horseIds } }, { riderId: { in: riderIds } }],
    } satisfies Prisma.EntryWhereInput;
    const events = await this.events.list(query, {
      OR: [{ id: { in: eventIds } }, { competitions: { some: { entries: { some: entered } } } }],
    });
    const entries = await this.db.client.entry.findMany({
      where: { ...entered, competition: { eventId: { in: events.map((e) => e.id) } } },
      select: {
        horseId: true,
        riderId: true,
        horse: { select: { name: true } },
        rider: { select: { name: true } },
        competition: { select: { eventId: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const named = (pairs: [string, LocalizedText][]) => [...new Map(pairs).values()];
    return events.map((event) => {
      const here = entries.filter((e) => e.competition.eventId === event.id);
      return {
        ...event,
        because: {
          event: eventIds.includes(event.id),
          horses: named(
            here
              .filter((e) => horseIds.includes(e.horseId))
              .map((e) => [e.horseId, e.horse.name as LocalizedText]),
          ),
          riders: named(
            here
              .filter((e) => riderIds.includes(e.riderId))
              .map((e) => [e.riderId, e.rider.name as LocalizedText]),
          ),
        },
      };
    });
  }
}
