import { Module } from '@nestjs/common';
import { OrganiserEventsController } from './organiser-events.controller.js';
import { OrganiserEventsService } from './organiser-events.service.js';

@Module({ controllers: [OrganiserEventsController], providers: [OrganiserEventsService] })
export class OrganiserModule {}
