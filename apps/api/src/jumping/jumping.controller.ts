import { AllowAnonymous, Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiOkResponse, ApiParam } from '@nestjs/swagger';
import { z } from 'zod';
import {
  Arena,
  ArenaInput,
  JumpingClass,
  RoundInput,
  RoundView,
  StartOrderInput,
} from './jumping.schemas.js';
import { JumpingService } from './jumping.service.js';

const ROUNDS = { 'round-1': 'ROUND_1', 'jump-off': 'JUMP_OFF' } as const;
const Round = z.enum(['round-1', 'jump-off']).transform((r) => ROUNDS[r]);

@AllowAnonymous()
@Controller('competitions/:id/jumping')
export class JumpingClassController {
  constructor(private readonly jumping: JumpingService) {}

  /** A show-jumping class: its course, start order and standings, placed as the FEI rules say. */
  @Get()
  @ApiOkResponse({ standardSchema: JumpingClass })
  view(@Param('id', ParseUUIDPipe) id: string) {
    return this.jumping.view(id);
  }
}

@Roles(['organiser'])
@Controller('organiser/events/:id/competitions/:competitionId')
export class OrganiserJumpingController {
  constructor(private readonly jumping: JumpingService) {}

  /** Replaces a show-jumping class's course: the time allowed and the fences, in order. */
  @Put('arena')
  @ApiOkResponse({ standardSchema: Arena })
  setArena(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: ArenaInput }) input: ArenaInput,
  ) {
    return this.jumping.setArena(session.user.id, id, competitionId, input);
  }

  /** Sets the start order: every horse entered, once, in the order they go. */
  @Put('start-order')
  @ApiOkResponse({ standardSchema: JumpingClass })
  setStartOrder(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: StartOrderInput }) input: StartOrderInput,
  ) {
    return this.jumping.setStartOrder(session.user.id, id, competitionId, input);
  }

  /**
   * Enters or corrects a pair's round while the class is live; logged in the event's history.
   * Only pairs equal on penalties for first place ride the jump-off, over its fences.
   */
  @Put('jumping/:entryId/:round')
  @ApiParam({ name: 'round', enum: Object.keys(ROUNDS) })
  @ApiOkResponse({ standardSchema: RoundView })
  setRound(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @Param('round', { schema: Round }) round: z.output<typeof Round>,
    @Body({ schema: RoundInput }) input: RoundInput,
  ) {
    return this.jumping.setRound(session.user.id, id, competitionId, entryId, round, input);
  }

  /** Takes back a round entered by mistake. */
  @Delete('jumping/:entryId/:round')
  @HttpCode(204)
  @ApiParam({ name: 'round', enum: Object.keys(ROUNDS) })
  deleteRound(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @Param('round', { schema: Round }) round: z.output<typeof Round>,
  ) {
    return this.jumping.deleteRound(session.user.id, id, competitionId, entryId, round);
  }
}
