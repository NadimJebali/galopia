import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service.js';
import { ChangeList, type Change } from './changes.schemas.js';

@Injectable()
export class ChangesService {
  constructor(private readonly db: DatabaseService) {}

  /** An organiser's event's change history, newest first (404 for someone else's event). */
  async list(organiserId: string, eventId: string): Promise<Change[]> {
    const event = await this.db.client.event.findFirst({
      where: { id: eventId, organiserId },
      select: { id: true },
    });
    if (!event) throw new NotFoundException('No such event among yours');
    const rows = await this.db.client.change.findMany({
      where: { eventId },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { at: 'desc' },
    });
    return rows.map((c) => ({
      id: c.id,
      at: c.at.toISOString(),
      actor: c.actor,
      subject: c.subject,
      subjectId: c.subjectId,
      action: c.action,
      before: (c.before as Change['before']) ?? null,
      after: (c.after as Change['after']) ?? null,
    }));
  }
}

@Roles(['organiser'])
@Controller('organiser/events/:id/changes')
export class ChangesController {
  constructor(private readonly changes: ChangesService) {}

  /** Who changed what in the event, when, with the values before and after; newest first. */
  @Get()
  @ApiOkResponse({ standardSchema: ChangeList })
  list(@Session() session: UserSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.changes.list(session.user.id, id);
  }
}
