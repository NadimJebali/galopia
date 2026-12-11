import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service.js';
import { CHANGES_PAGE, ChangePage, ChangesQuery, type Change } from './changes.schemas.js';

@Injectable()
export class ChangesService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * An organiser's event's change history, newest first, 100 at a time (404 for someone else's
   * event). Changes made together share a moment, so they are ordered by moment, then id.
   */
  async list(organiserId: string, eventId: string, { before }: ChangesQuery): Promise<ChangePage> {
    const event = await this.db.client.event.findFirst({
      where: { id: eventId, organiserId },
      select: { id: true },
    });
    if (!event) throw new NotFoundException('No such event among yours');
    const after = before
      ? await this.db.client.change.findFirst({ where: { id: before, eventId } })
      : null;
    const rows = await this.db.client.change.findMany({
      where: {
        eventId,
        ...(after && {
          OR: [{ at: { lt: after.at } }, { at: after.at, id: { lt: after.id } }],
        }),
      },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: CHANGES_PAGE + 1,
    });
    const page = rows.slice(0, CHANGES_PAGE);
    const items = page.map((c) => ({
      id: c.id,
      at: c.at.toISOString(),
      actor: c.actor,
      subject: c.subject,
      subjectId: c.subjectId,
      action: c.action,
      before: (c.before as Change['before']) ?? null,
      after: (c.after as Change['after']) ?? null,
    }));
    return { items, next: rows.length > CHANGES_PAGE ? page.at(-1)!.id : null };
  }
}

@Roles(['organiser'])
@Controller('organiser/events/:id/changes')
export class ChangesController {
  constructor(private readonly changes: ChangesService) {}

  /** Who changed what in the event, when, with the values before and after; newest first. */
  @Get()
  @ApiOkResponse({ standardSchema: ChangePage })
  list(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Query({ schema: ChangesQuery }) query: ChangesQuery,
  ) {
    return this.changes.list(session.user.id, id, query);
  }
}
