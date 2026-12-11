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
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiProduces } from '@nestjs/swagger';
import { LiveStandings } from './live-standings.js';
import {
  ClosedCompetitionList,
  CompetitionState,
  CorrectionInput,
  GateRecordBatch,
  GateRecordList,
  GateRecordReceipt,
  GateRecordView,
  Standings,
} from './timing.schemas.js';
import { TimingService } from './timing.service.js';

/** Where an official's phone sends what they record. */
@Controller('official/competitions/:competitionId/gates/:gateId/records')
export class GateRecordsController {
  constructor(private readonly timing: TimingService) {}

  /** The official's own records at this gate that count, for the phone to correct them. */
  @Get()
  @ApiOkResponse({ standardSchema: GateRecordList })
  mine(
    @Session() session: UserSession,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('gateId', ParseUUIDPipe) gateId: string,
  ) {
    return this.timing.ownRecords(session.user.id, competitionId, gateId);
  }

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
/** Competitions as admins manage them. */
@Roles(['admin'])
@Controller('admin/competitions')
export class AdminCompetitionsController {
  constructor(private readonly timing: TimingService) {}

  /** The most recently closed competitions, at most 50. */
  @Get('closed')
  @ApiOkResponse({ standardSchema: ClosedCompetitionList })
  closed() {
    return this.timing.closed();
  }

  /**
   * Reopens a closed competition: its results are withdrawn and timing reopens, for corrections
   * and records still to come. Logged in the event's change history. 409 unless it is closed.
   */
  @Post(':id/reopen')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: CompetitionState })
  reopen(@Session() session: UserSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.timing.reopen(session.user.id, id);
  }
}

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

  /** Every gate record of the competition, corrected ones included, in time order. */
  @Get('records')
  @ApiOkResponse({ standardSchema: GateRecordList })
  records(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.timing.records(session.user.id, id, competitionId);
  }

  /**
   * Corrects a gate record while the competition is live: a new record supersedes it, keeping
   * what isn't sent. 409 if it has been corrected since, or the competition isn't live.
   */
  @Post('records/:recordId/correction')
  @ApiCreatedResponse({ standardSchema: GateRecordView })
  correct(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('recordId', ParseUUIDPipe) recordId: string,
    @Body({ schema: CorrectionInput }) input: CorrectionInput,
  ) {
    return this.timing.correct(session.user.id, id, competitionId, recordId, input);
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
