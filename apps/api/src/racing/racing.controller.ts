import { AllowAnonymous, Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { Race, RaceCardInput, RaceResultInput } from './racing.schemas.js';
import { RacingService } from './racing.service.js';

@AllowAnonymous()
@Controller('competitions/:id/race')
export class RaceController {
  constructor(private readonly racing: RacingService) {}

  /** A race: its card, each horse's recent form, and its result once entered (final when closed). */
  @Get()
  @ApiOkResponse({ standardSchema: Race })
  view(@Param('id', ParseUUIDPipe) id: string) {
    return this.racing.view(id);
  }
}

@Roles(['organiser'])
@Controller('organiser/events/:id/competitions/:competitionId')
export class OrganiserRaceController {
  constructor(private readonly racing: RacingService) {}

  /** Sets the race's distance and going, and every runner's trainer, draw, weight, rating and silks. */
  @Put('race-card')
  @ApiOkResponse({ standardSchema: Race })
  setCard(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: RaceCardInput }) input: RaceCardInput,
  ) {
    return this.racing.setCard(session.user.id, id, competitionId, input);
  }

  /** Enters or corrects the result while the race is live; logged in the event's history. */
  @Put('race-result')
  @ApiOkResponse({ standardSchema: Race })
  setResult(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: RaceResultInput }) input: RaceResultInput,
  ) {
    return this.racing.setResult(session.user.id, id, competitionId, input);
  }

  /** Takes back a result entered by mistake, while the race is live. */
  @Delete('race-result')
  @HttpCode(204)
  async clearResult(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    await this.racing.setResult(session.user.id, id, competitionId, null);
  }
}
