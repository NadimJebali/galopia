import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { EventsQuery } from '../events/events.schemas.js';
import { FollowedEventList, FollowKind, Following, FollowState } from './follows.schemas.js';
import { FollowsService } from './follows.service.js';

/** What the signed-in account follows. Every call needs a session. */
@Controller('me')
export class FollowsController {
  constructor(private readonly follows: FollowsService) {}

  /** Everything the account follows. */
  @Get('follows')
  @ApiOkResponse({ standardSchema: Following })
  list(@Session() session: UserSession) {
    return this.follows.list(session.user.id);
  }

  /** Whether the account follows an event, horse or rider. */
  @Get('follows/:kind/:id')
  @ApiOkResponse({ standardSchema: FollowState })
  state(
    @Session() session: UserSession,
    @Param('kind', { schema: FollowKind }) kind: FollowKind,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.follows.state(session.user.id, kind, id);
  }

  /** Follows an event, horse or rider: 404 if there is none, 409 past the limit. */
  @Put('follows/:kind/:id')
  @ApiOkResponse({ standardSchema: FollowState })
  follow(
    @Session() session: UserSession,
    @Param('kind', { schema: FollowKind }) kind: FollowKind,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.follows.follow(session.user.id, kind, id);
  }

  /** Stops following; nothing happens if it wasn't followed. */
  @Delete('follows/:kind/:id')
  @HttpCode(204)
  @ApiNoContentResponse()
  async unfollow(
    @Session() session: UserSession,
    @Param('kind', { schema: FollowKind }) kind: FollowKind,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.follows.unfollow(session.user.id, kind, id);
  }

  /** The calendar's events that the account follows, or where what it follows is entered. */
  @Get('calendar')
  @ApiOkResponse({ standardSchema: FollowedEventList })
  calendar(@Session() session: UserSession, @Query({ schema: EventsQuery }) query: EventsQuery) {
    return this.follows.calendar(session.user.id, query);
  }
}
