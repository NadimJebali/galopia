import { AllowAnonymous, Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Sse,
} from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiProduces } from '@nestjs/swagger';
import { LiveStandings } from './live-standings.js';
import {
  CompetitionState,
  GateRecordBatch,
  GateRecordReceipt,
  Standings,
} from './timing.schemas.js';
import { TimingService } from './timing.service.js';

/** Where an official's phone sends what they record. */
@Controller('official/competitions/:competitionId/gates/:gateId/records')
export class GateRecordsController {
  constructor(private readonly timing: TimingService) {}

  /** Stores a batch of records; sending one again is harmless. */
  @Post()
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: GateRecordReceipt })
  record(
    @Session() session: UserSession,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @Body({ schema: GateRecordBatch }) batch: GateRecordBatch,
  ) {
    return this.timing.record(session.user.id, competitionId, gateId, batch);
  }
}

@AllowAnonymous()
@Controller('competitions/:id/standings')
export class StandingsController {
  constructor(private readonly timing: TimingService) {}

  /** An endurance competition's live standings, from every gate record so far. Public. */
  @Get()
  @ApiOkResponse({ standardSchema: Standings })
  standings(@Param('id', ParseUUIDPipe) id: string) {
    return this.timing.standings(id);
  }
}

@AllowAnonymous()
@Controller('competitions/:id/stream')
export class StandingsStreamController {
  constructor(private readonly live: LiveStandings) {}

  /**
   * An endurance competition's standings as Server-Sent Events: the standings on connect, then
   * the whole standings again, numbered, at every change. Public.
   */
  @Sse()
  @ApiProduces('text/event-stream')
  @ApiHeader({
    name: 'Last-Event-ID',
    required: false,
    description: 'The number of the last update seen: only newer standings are sent.',
  })
  @ApiOkResponse({
    description: 'Events of type `standings`, each an `id` and the Standings as JSON `data`.',
  })
  stream(@Param('id', ParseUUIDPipe) id: string, @Headers('last-event-id') lastEventId?: string) {
    return this.live.watch(id, lastEventId);
  }
}

/** Starting and closing an organiser's competition. */
@Roles(['organiser'])
@Controller('organiser/events/:id/competitions/:competitionId')
export class CompetitionStateController {
  constructor(private readonly timing: TimingService) {}

  /** Starts a competition: it shows as live, ride times count from now, and officials can record. */
  @Post('start')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: CompetitionState })
  start(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.timing.start(session.user.id, id, competitionId);
  }

  /** Closes a live competition: recording stops and an endurance ride's results become final. */
  @Post('close')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: CompetitionState })
  close(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.timing.close(session.user.id, id, competitionId);
  }
}
