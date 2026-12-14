import { Module } from '@nestjs/common';
import { TimingModule } from '../timing/timing.module.js';
import { NotificationSender } from './notification-sender.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [TimingModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationSender],
})
export class NotificationsModule {}
