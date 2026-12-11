import { Module } from '@nestjs/common';
import { OrganiserRaceController, RaceController } from './racing.controller.js';
import { RacingService } from './racing.service.js';

@Module({
  controllers: [RaceController, OrganiserRaceController],
  providers: [RacingService],
})
export class RacingModule {}
