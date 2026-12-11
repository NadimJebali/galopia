import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { HorsePage, HorseProfile, HorsesQuery } from './profiles.schemas.js';
import { HorsesService } from './horses.service.js';

@AllowAnonymous()
@Controller('horses')
export class HorsesController {
  constructor(private readonly horses: HorsesService) {}

  /** A page of horses by name, filtered by discipline, age band and governorate. */
  @Get()
  @ApiOkResponse({ standardSchema: HorsePage })
  list(@Query({ schema: HorsesQuery }) query: HorsesQuery) {
    return this.horses.list(query);
  }

  /** A horse's facts and every competition it was entered in, most recent first. */
  @Get(':id')
  @ApiOkResponse({ standardSchema: HorseProfile })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.horses.get(id);
  }
}
