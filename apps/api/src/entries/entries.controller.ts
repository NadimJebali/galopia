import { Roles, Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  Entry,
  EntryChange,
  EntryInput,
  EntryList,
  EntryListFile,
  ImportReport,
} from './entries.schemas.js';
import { EntriesService } from './entries.service.js';

/** A competition's entries, managed by its event's organiser. */
@Roles(['organiser'])
@Controller('organiser/events/:id/competitions/:competitionId/entries')
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  /** A competition's entries, withdrawn ones included. */
  @Get()
  @ApiOkResponse({ standardSchema: EntryList })
  list(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
  ) {
    return this.entries.list(session.user.id, id, competitionId);
  }

  /** Checks an entry list (CSV) row by row. Saves nothing. */
  @Post('import/check')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: ImportReport })
  check(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: EntryListFile }) file: EntryListFile,
  ) {
    return this.entries.check(session.user.id, id, competitionId, file.csv);
  }

  /** Imports an entry list: every row in one transaction, or none if any row has a problem. */
  @Post('import')
  @HttpCode(201)
  @ApiCreatedResponse({ standardSchema: EntryList })
  import(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: EntryListFile }) file: EntryListFile,
  ) {
    return this.entries.import(session.user.id, id, competitionId, file.csv);
  }

  /** Adds one entry, matching or creating its rider, horse and club. */
  @Post()
  @HttpCode(201)
  @ApiCreatedResponse({ standardSchema: Entry })
  add(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Body({ schema: EntryInput }) input: EntryInput,
  ) {
    return this.entries.add(session.user.id, id, competitionId, input);
  }

  /** Changes an entry's bib, or withdraws it (or puts it back). */
  @Patch(':entryId')
  @ApiOkResponse({ standardSchema: Entry })
  change(
    @Session() session: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('competitionId', ParseUUIDPipe) competitionId: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
    @Body({ schema: EntryChange }) change: EntryChange,
  ) {
    return this.entries.change(session.user.id, id, competitionId, entryId, change);
  }
}
