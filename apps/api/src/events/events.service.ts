import type { Event as EventRow } from '@galopia/db';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { nextTunisDay, tunisDay } from '../tunis-time.js';
import type { Event, EventsQuery } from './events.schemas.js';

@Injectable()
export class EventsService {
  constructor(private readonly db: DatabaseService) {}

  async list({
    from,
    to,
    discipline,
    governorate,
    status,
    order = 'asc',
  }: EventsQuery): Promise<Event[]> {
    const start = tunisDay(from);
    // An event is in the range if any part of it is: it starts before the range ends,
    // and it ends (or, for a one-day event, starts) after the range begins.
    const rows = await this.db.client.event.findMany({
      where: {
        startsAt: { lt: nextTunisDay(to) },
        OR: [{ endsAt: { gte: start } }, { endsAt: null, startsAt: { gte: start } }],
        discipline,
        governorate,
        status: status && { in: [status].flat() },
      },
      orderBy: { startsAt: order },
    });
    return rows.map(toEvent);
  }
}

function toEvent(row: EventRow): Event {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name as Event['name'],
    venue: row.venue as Event['venue'],
    governorate: row.governorate,
    discipline: row.discipline,
    level: row.level as Event['level'],
    detail: row.detail as Event['detail'],
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt?.toISOString() ?? null,
    status: row.status,
    isSample: row.isSample,
  };
}
