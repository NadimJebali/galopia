import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  Assignment,
  AssignmentList,
  CompetitionOfficials,
  Official,
  OfficialGate,
  OfficialInvite,
} from './officials.schemas.js';
import { OfficialsService } from './officials.service.js';

/** A competition's officials, managed by its event's organiser. */
@Roles(['organiser'])
@Controller('organiser/events/:id/competitions/:competitionId/officials')
export class OrganiserOfficialsController {
  constructor(private readonly officials: OfficialsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: CompetitionOfficials })
  list(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.officials.list(session.user.id, id, competitionId);
  }

  /** Invites a phone number to a gate, and texts it. */
  @Post()
  @HttpCode(201)
  @ApiCreatedResponse({ standardSchema: Official })
  invite(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: OfficialInvite }) invite: OfficialInvite,
  ) {
    return this.officials.invite(session.user.id, id, competitionId, invite);
  }

  @Delete(':assignmentId')
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ) {
    await this.officials.remove(session.user.id, id, competitionId, assignmentId);
  }
}

/** The signed-in user's invitations and gates. */
@Controller('me/assignments')
export class MyAssignmentsController {
  constructor(private readonly officials: OfficialsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: AssignmentList })
  list(@Session() session: UserSession) {
    return this.officials.mine(session.user.id);
  }

  @Post(':id/accept')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: Assignment })
  accept(@Session() session: UserSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.officials.accept(session.user.id, id);
  }
}

/** Where an official works: open only to the official assigned there. */
@Controller('official/competitions/:competitionId/gates/:gateId')
export class OfficialGateController {
  constructor(private readonly officials: OfficialsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: OfficialGate })
  gate(
    @Session() session: UserSession,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('gateId', ParseUUIDPipe) gateId: string,
  ) {
    return this.officials.gate(session.user.id, competitionId, gateId);
  }
}
