import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  NotificationPage,
  NotificationSettings,
  NotificationsQuery,
  ReadInput,
  UnreadCount,
} from './notifications.schemas.js';
import { NotificationsService } from './notifications.service.js';

/** The signed-in account's notifications. Every call needs a session. */
@Controller('me')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Newest first, 30 at a time, with how many are unread. */
  @Get('notifications')
  @ApiOkResponse({ standardSchema: NotificationPage })
  list(
    @Session() session: UserSession,
    @Query({ schema: NotificationsQuery }) query: NotificationsQuery,
  ) {
    return this.notifications.list(session.user.id, query);
  }

  /** How many notifications are unread, for the bell. */
  @Get('notifications/unread')
  @ApiOkResponse({ standardSchema: UnreadCount })
  unread(@Session() session: UserSession) {
    return this.notifications.unreadCount(session.user.id);
  }

  /** Marks read every notification up to the newest one shown. */
  @Post('notifications/read')
  @HttpCode(204)
  @ApiNoContentResponse()
  async read(@Session() session: UserSession, @Body({ schema: ReadInput }) input: ReadInput) {
    await this.notifications.markRead(session.user.id, input.upTo);
  }

  /** Which kinds of notification the account wants; all of them unless it said otherwise. */
  @Get('notification-settings')
  @ApiOkResponse({ standardSchema: NotificationSettings })
  settings(@Session() session: UserSession) {
    return this.notifications.settings(session.user.id);
  }

  @Put('notification-settings')
  @ApiOkResponse({ standardSchema: NotificationSettings })
  saveSettings(
    @Session() session: UserSession,
    @Body({ schema: NotificationSettings }) input: NotificationSettings,
  ) {
    return this.notifications.saveSettings(session.user.id, input);
  }
}
