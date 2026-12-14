import { Injectable } from '@nestjs/common';
import type { Prisma } from '@galopia/db';
import { DatabaseService } from '../database/database.service.js';
import {
  NOTIFICATIONS_DAYS,
  NOTIFICATIONS_PAGE,
  type Notification,
  type NotificationSettings,
  type NotificationsQuery,
  type Placing,
} from './notifications.schemas.js';

const withFacts = {
  competition: {
    select: {
      id: true,
      class: true,
      discipline: true,
      event: { select: { id: true, slug: true, name: true } },
    },
  },
  entry: {
    select: {
      horse: { select: { id: true, name: true } },
      rider: { select: { id: true, name: true } },
    },
  },
  gate: { select: { kind: true, distanceKm: true } },
} satisfies Prisma.NotificationInclude;

type Row = Prisma.NotificationGetPayload<{ include: typeof withFacts }>;
type Name = Notification['event']['name'];

const DEFAULTS: NotificationSettings = {
  gatePassed: true,
  out: true,
  finished: true,
  results: true,
};

/** An account's notifications, what it has read, and what it wants to hear about. */
@Injectable()
export class NotificationsService {
  constructor(private readonly db: DatabaseService) {}

  /** Newest first, 30 at a time; `before` starts after the last one of the page before. */
  async list(userId: string, { before }: NotificationsQuery) {
    const [readUpTo, after] = await Promise.all([
      this.readUpTo(userId),
      before
        ? this.db.client.notification.findFirst({
            where: { id: before, userId },
            select: { id: true, createdAt: true },
          })
        : null,
    ]);
    const rows = await this.db.client.notification.findMany({
      where: {
        ...this.kept(userId),
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      include: withFacts,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: NOTIFICATIONS_PAGE + 1,
    });
    const page = rows.slice(0, NOTIFICATIONS_PAGE);
    return {
      items: page.map((row) => toNotification(row, readUpTo)),
      unread: await this.unread(userId, readUpTo),
      next: rows.length > NOTIFICATIONS_PAGE ? page.at(-1)!.id : null,
    };
  }

  async unreadCount(userId: string) {
    return { count: await this.unread(userId, await this.readUpTo(userId)) };
  }

  /** Marks read everything up to the newest notification shown; reading never goes back. */
  async markRead(userId: string, upTo: string) {
    await this.db.client.$executeRaw`
      INSERT INTO "NotificationSettings" ("userId", "readUpTo") VALUES (${userId}, ${new Date(upTo)})
      ON CONFLICT ("userId") DO UPDATE
      SET "readUpTo" = GREATEST("NotificationSettings"."readUpTo", EXCLUDED."readUpTo")`;
  }

  async settings(userId: string): Promise<NotificationSettings> {
    const row = await this.db.client.notificationSettings.findUnique({ where: { userId } });
    return row ? pick(row) : DEFAULTS;
  }

  async saveSettings(userId: string, input: NotificationSettings) {
    const row = await this.db.client.notificationSettings.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
    });
    return pick(row);
  }

  private async readUpTo(userId: string) {
    const row = await this.db.client.notificationSettings.findUnique({
      where: { userId },
      select: { readUpTo: true },
    });
    return row?.readUpTo ?? null;
  }

  private unread(userId: string, readUpTo: Date | null) {
    return this.db.client.notification.count({
      where: { ...this.kept(userId), ...(readUpTo && { createdAt: { gt: readUpTo } }) },
    });
  }

  /** What is kept: the last 90 days (older ones go when the next one comes). */
  private kept(userId: string): Prisma.NotificationWhereInput {
    return {
      userId,
      AND: [{ createdAt: { gte: new Date(Date.now() - NOTIFICATIONS_DAYS * 86_400_000) } }],
    };
  }
}

const pick = ({ gatePassed, out, finished, results }: NotificationSettings) => ({
  gatePassed,
  out,
  finished,
  results,
});

function toNotification(row: Row, readUpTo: Date | null): Notification {
  const { competition, entry, gate } = row;
  return {
    id: row.id,
    kind: row.kind,
    createdAt: row.createdAt.toISOString(),
    read: readUpTo !== null && row.createdAt <= readUpTo,
    event: {
      id: competition.event.id,
      slug: competition.event.slug,
      name: competition.event.name as Name,
    },
    competition: {
      id: competition.id,
      class: competition.class,
      discipline: competition.discipline,
    },
    entryId: row.entryId,
    horse: entry && { id: entry.horse.id, name: entry.horse.name as Name },
    rider: entry && { id: entry.rider.id, name: entry.rider.name as Name },
    gate,
    reason: row.reason,
    position: row.position,
    placings: (row.placings as Placing[] | null) ?? [],
  };
}
