import { Module } from '@nestjs/common';
import { SmsModule } from '../sms/sms.module.js';
import {
  MyAssignmentsController,
  OfficialGateController,
  OrganiserOfficialsController,
} from './officials.controller.js';
import { OfficialsService } from './officials.service.js';

@Module({
  imports: [SmsModule],
  controllers: [OrganiserOfficialsController, MyAssignmentsController, OfficialGateController],
  providers: [OfficialsService],
  exports: [OfficialsService],
})
export class OfficialsModule {}
