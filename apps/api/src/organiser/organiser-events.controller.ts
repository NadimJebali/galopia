import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { EventInput, OrganiserEvent, OrganiserEventList } from './organiser.schemas.js';
import { OrganiserEventsService } from './organiser-events.service.js';

/** The organiser's own events. Every call needs the organiser role, checked on each request. */
@Roles(['organiser'])
@Controller('organiser/events')
export class OrganiserEventsController {
  constructor(private readonly events: OrganiserEventsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: OrganiserEventList })
  list(@Session() session: UserSession) {
    return this.events.list(session.user.id);
  }

  @Get(':id')
  @ApiOkResponse({ standardSchema: OrganiserEvent })
  get(@Session() session: UserSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.events.get(session.user.id, id);
  }

  /** Creates an event, open for entries, which the calendar lists at once. */
  @Post()
  @HttpCode(201)
  @ApiCreatedResponse({ standardSchema: OrganiserEvent })
  create(@Session() session: UserSession, @Body({ schema: EventInput }) input: EventInput) {
    return this.events.create(session.user.id, input);
  }

  @Put(':id')
  @ApiOkResponse({ standardSchema: OrganiserEvent })
  update(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: EventInput }) input: EventInput,
  ) {
    return this.events.update(session.user.id, id, input);
  }
}
