import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { EventDetail, EventList, EventsQuery } from './events.schemas.js';
import { EventsService } from './events.service.js';

@AllowAnonymous()
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  /** Events taking place between two days (inclusive, Tunisia time), earliest first. */
  @Get()
  @ApiOkResponse({ standardSchema: EventList })
  list(@Query({ schema: EventsQuery }) query: EventsQuery) {
    return this.events.list(query);
  }

  /** One event with its programme, and the course and rules of each endurance competition. */
  @Get(':slug')
  @ApiOkResponse({ standardSchema: EventDetail })
  get(@Param('slug') slug: string) {
    return this.events.get(slug);
  }
}
