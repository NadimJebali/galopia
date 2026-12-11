import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { ClubList, RiderPage, RiderProfile, RidersQuery } from './profiles.schemas.js';
import { RidersService } from './riders.service.js';

@AllowAnonymous()
@Controller()
export class RidersController {
  constructor(private readonly riders: RidersService) {}

  /** A page of riders by name, filtered by club. */
  @Get('riders')
  @ApiOkResponse({ standardSchema: RiderPage })
  list(@Query({ schema: RidersQuery }) query: RidersQuery) {
    return this.riders.list(query);
  }

  /** A rider's club, horses and every competition they were entered in, most recent first. */
  @Get('riders/:id')
  @ApiOkResponse({ standardSchema: RiderProfile })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.riders.get(id);
  }

  /** Every club by name, for the riders list's filter. */
  @Get('clubs')
  @ApiOkResponse({ standardSchema: ClubList })
  clubs() {
    return this.riders.clubs();
  }
}
