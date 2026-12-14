import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AdminModule } from './admin/admin.module.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { ChangesModule } from './changes/changes.module.js';
import { DatabaseModule } from './database/database.module.js';
import { EventsModule } from './events/events.module.js';
import { JumpingModule } from './jumping/jumping.module.js';
import { RacingModule } from './racing/racing.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { FollowsModule } from './follows/follows.module.js';
import { EntriesModule } from './entries/entries.module.js';
import { ProfilesModule } from './profiles/profiles.module.js';
import { OfficialsModule } from './officials/officials.module.js';
import { TimingModule } from './timing/timing.module.js';
import { OrganiserModule } from './organiser/organiser.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
    DatabaseModule,
    AuthModule,
    EventsModule,
    OrganiserModule,
    EntriesModule,
    ProfilesModule,
    OfficialsModule,
    TimingModule,
    JumpingModule,
    RacingModule,
    FollowsModule,
    NotificationsModule,
    AdminModule,
    ChangesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
