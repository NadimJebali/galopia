import type { Competition, Event as EventRow, Prisma } from '@galopia/db';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { logChanges } from '../changes/changes.js';
import { DatabaseService } from '../database/database.service.js';
import { toTunisDate, toTunisLocal, tunisDay, tunisTime } from '../tunis-time.js';
import type { EventInput, OrganiserEvent } from './organiser.schemas.js';

type Row = EventRow & { competitions: Competition[] };
const withCompetitions = { competitions: { orderBy: { position: 'asc' } } } as const;
const unique = <T>(values: T[]) => [...new Set(values)];

/**
 * The calendar shows one line per event: its classes, and its distances in each language.
 * Organiser events derive them from their competitions; sample events carry their own.
 */
function calendarSummary(competitions: EventInput['competitions']) {
  const classes = unique(competitions.map((c) => c.class)).join(' · ');
  const km = unique(competitions.flatMap((c) => (c.distanceKm ? [c.distanceKm] : [])));
  const distances = (unit: string) => km.map((d) => `${d} ${unit}`).join(' · ');
  return {
    level: { en: classes, fr: classes, ar: classes },
    detail: { en: distances('km'), fr: distances('km'), ar: distances('كم') },
  };
}

/** The columns an event's form fills in, the same on create and edit. */
function eventColumns(input: EventInput) {
  const opening = input.competitions
    .map((c) => c.startsAt)
    .filter((t) => t.startsWith(input.startDate))
    .sort()[0];
  return {
    name: input.name,
    venue: input.venue,
    governorate: input.governorate,
    description: input.description,
    // The programme's first competition, or the opening day itself when nothing starts that day.
    startsAt: opening ? tunisTime(opening) : tunisDay(input.startDate),
    endsAt: input.endDate > input.startDate ? tunisDay(input.endDate) : null,
    // An event is listed under the discipline of the first competition in its programme.
    discipline: input.competitions[0]!.discipline,
    ...calendarSummary(input.competitions),
  } satisfies Prisma.EventUpdateInput;
}

const competitionColumns = (c: EventInput['competitions'][number], position: number) => ({
  position,
  discipline: c.discipline,
  class: c.class,
  distanceKm: c.distanceKm ?? null,
  startsAt: tunisTime(c.startsAt),
});

function toOrganiserEvent(row: Row): OrganiserEvent {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name as OrganiserEvent['name'],
    venue: row.venue as OrganiserEvent['venue'],
    governorate: row.governorate as OrganiserEvent['governorate'],
    startDate: toTunisDate(row.startsAt),
    endDate: toTunisDate(row.endsAt ?? row.startsAt),
    description: (row.description as OrganiserEvent['description'] | null) ?? {
      en: '',
      fr: '',
      ar: '',
    },
    status: row.status,
    competitions: row.competitions.map((c) => ({
      id: c.id,
      discipline: c.discipline,
      class: c.class,
      distanceKm: c.distanceKm,
      startsAt: toTunisLocal(c.startsAt),
      status: c.status,
    })),
  };
}

const slugify = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

/** Events as their organiser sees them. Every method is scoped to that organiser's own events. */
@Injectable()
export class OrganiserEventsService {
  constructor(private readonly db: DatabaseService) {}

  async list(organiserId: string): Promise<OrganiserEvent[]> {
    const rows = await this.db.client.event.findMany({
      where: { organiserId },
      include: withCompetitions,
      orderBy: { startsAt: 'desc' },
    });
    return rows.map(toOrganiserEvent);
  }

  async get(organiserId: string, id: string): Promise<OrganiserEvent> {
    const row = await this.db.client.event.findFirst({
      where: { id, organiserId },
      include: withCompetitions,
    });
    // Someone else's event answers the same as a missing one.
    if (!row) throw new NotFoundException('No such event among yours');
    return toOrganiserEvent(row);
  }

  async create(organiserId: string, input: EventInput): Promise<OrganiserEvent> {
    return this.db.client.$transaction(async (tx) => {
      const event = toOrganiserEvent(
        await tx.event.create({
          data: {
            ...eventColumns(input),
            slug: `${slugify(input.name.en) || 'event'}-${randomBytes(3).toString('hex')}`,
            status: 'ENTRIES_OPEN',
            organiser: { connect: { id: organiserId } },
            competitions: { create: input.competitions.map(competitionColumns) },
          },
          include: withCompetitions,
        }),
      );
      await logChanges(tx, [
        {
          eventId: event.id,
          actorId: organiserId,
          subject: 'EVENT',
          subjectId: event.id,
          action: 'CREATED',
          after: event,
        },
      ]);
      return event;
    });
  }

  /**
   * Replaces the event's details and programme. Competitions sent with their id are updated
   * (later, entries will hang off them); those left out are removed; the rest are new.
   */
  async update(organiserId: string, id: string, input: EventInput): Promise<OrganiserEvent> {
    const existing = await this.get(organiserId, id);
    const known = new Set(existing.competitions.map((c) => c.id));
    const kept = input.competitions.flatMap((c) => (c.id && known.has(c.id) ? [c.id] : []));
    const recorded = await this.db.client.gateRecord.count({
      where: { competition: { eventId: id }, competitionId: { notIn: kept } },
    });
    if (recorded) {
      throw new BadRequestException('A competition with timing records can’t be removed');
    }

    return this.db.client.$transaction(async (tx) => {
      await tx.competition.deleteMany({ where: { eventId: id, id: { notIn: kept } } });
      for (const [position, c] of input.competitions.entries()) {
        if (c.id && known.has(c.id))
          await tx.competition.update({
            where: { id: c.id },
            data: competitionColumns(c, position),
          });
        else
          await tx.competition.create({
            data: { ...competitionColumns(c, position), eventId: id },
          });
      }
      const event = toOrganiserEvent(
        await tx.event.update({
          where: { id },
          data: eventColumns(input),
          include: withCompetitions,
        }),
      );
      await logChanges(tx, [
        {
          eventId: id,
          actorId: organiserId,
          subject: 'EVENT',
          subjectId: id,
          action: 'UPDATED',
          before: existing,
          after: event,
        },
      ]);
      return event;
    });
  }
}
