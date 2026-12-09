import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { Course, CourseInput } from '../course/course.schemas.js';
import { OrganiserCourseService } from './organiser-course.service.js';
import { EventInput, OrganiserEvent, OrganiserEventList } from './organiser.schemas.js';
import { OrganiserEventsService } from './organiser-events.service.js';

/** The organiser's own events. Every call needs the organiser role, checked on each request. */
@Roles(['organiser'])
@Controller('organiser/events')
export class OrganiserEventsController {
  constructor(
    private readonly events: OrganiserEventsService,
    private readonly courses: OrganiserCourseService,
  ) {}

  /** The signed-in organiser's events. */
  @Get()
  @ApiOkResponse({ standardSchema: OrganiserEventList })
  list(@Session() session: UserSession) {
    return this.events.list(session.user.id);
  }

  /** One of the organiser's events, with its competitions. */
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

  /** Replaces an event's details and programme; a competition with timing records can't be removed. */
  @Put(':id')
  @ApiOkResponse({ standardSchema: OrganiserEvent })
  update(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: EventInput }) input: EventInput,
  ) {
    return this.events.update(session.user.id, id, input);
  }

  /** An endurance competition's loops, gates and rules (defaults until the organiser sets them). */
  @Get(':id/competitions/:competitionId/course')
  @ApiOkResponse({ standardSchema: Course })
  course(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.courses.get(session.user.id, id, competitionId);
  }

  /** Sets an endurance competition's loops, checkpoints and rules; gates with timing records stay. */
  @Put(':id/competitions/:competitionId/course')
  @ApiOkResponse({ standardSchema: Course })
  setCourse(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: CourseInput }) input: CourseInput,
  ) {
    return this.courses.set(session.user.id, id, competitionId, input);
  }
}
