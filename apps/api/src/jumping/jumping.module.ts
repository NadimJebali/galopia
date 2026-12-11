import { Module } from '@nestjs/common';
import { JumpingClassController, OrganiserJumpingController } from './jumping.controller.js';
import { JumpingService } from './jumping.service.js';

@Module({
  controllers: [JumpingClassController, OrganiserJumpingController],
  providers: [JumpingService],
})
export class JumpingModule {}
