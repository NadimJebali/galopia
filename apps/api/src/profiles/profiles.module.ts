import { Module } from '@nestjs/common';
import { HorsesController } from './horses.controller.js';
import { HorsesService } from './horses.service.js';
import { RidersController } from './riders.controller.js';
import { RidersService } from './riders.service.js';

@Module({
  controllers: [HorsesController, RidersController],
  providers: [HorsesService, RidersService],
})
export class ProfilesModule {}
