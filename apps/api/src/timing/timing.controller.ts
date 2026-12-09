import { AllowAnonymous, Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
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
