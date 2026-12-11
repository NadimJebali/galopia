import { Module } from '@nestjs/common';
import { ChangesController, ChangesService } from './changes.controller.js';

@Module({ controllers: [ChangesController], providers: [ChangesService] })
export class ChangesModule {}
