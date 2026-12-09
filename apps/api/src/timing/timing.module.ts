import { Module } from '@nestjs/common';
import { OfficialsModule } from '../officials/officials.module.js';
import { GateRecordsController, StandingsController } from './timing.controller.js';
import { TimingService } from './timing.service.js';

@Module({
  imports: [OfficialsModule],
  controllers: [GateRecordsController, StandingsController],
  providers: [TimingService],
})
export class TimingModule {}
