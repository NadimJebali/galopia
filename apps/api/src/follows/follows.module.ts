import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { FollowsController } from './follows.controller.js';
import { FollowsService } from './follows.service.js';

@Module({ imports: [EventsModule], controllers: [FollowsController], providers: [FollowsService] })
export class FollowsModule {}
