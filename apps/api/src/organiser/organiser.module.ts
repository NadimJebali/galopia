import { Module } from '@nestjs/common';
import { OrganiserEventsController } from './organiser-events.controller.js';
import { OrganiserCourseService } from './organiser-course.service.js';
import { OrganiserEventsService } from './organiser-events.service.js';

@Module({
  controllers: [OrganiserEventsController],
  providers: [OrganiserEventsService, OrganiserCourseService],
})
export class OrganiserModule {}
