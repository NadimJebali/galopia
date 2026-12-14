import { Module } from '@nestjs/common';
import { OfficialsModule } from '../officials/officials.module.js';
import {
  AdminCompetitionsController,
  CompetitionStateController,
  GateRecordsController,
  StandingsController,
  StandingsStreamController,
} from './timing.controller.js';
import { LiveStandings } from './live-standings.js';
import { TimingService } from './timing.service.js';

@Module({
  imports: [OfficialsModule],
  controllers: [
    GateRecordsController,
    StandingsController,
    StandingsStreamController,
    CompetitionStateController,
    AdminCompetitionsController,
  ],
  providers: [TimingService, LiveStandings],
  exports: [LiveStandings],
})
export class TimingModule {}
