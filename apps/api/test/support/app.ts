import { createPrismaClient, type PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { NotificationSender } from '../../src/notifications/notification-sender.js';
import { SmsService } from '../../src/sms/sms.service.js';

/**
 * The whole API, as main.ts builds it, against the test database. Pass `sms` to read the text
 * messages it sends (the one way out of the app the tests can't otherwise see).
 */
/** The app this test file runs, so emptying the database can wait for its background work. */
let current: INestApplication | null = null;

export async function createTestApp({
  sms,
}: { sms?: Pick<SmsService, 'send'> } = {}): Promise<INestApplication> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (sms) builder = builder.overrideProvider(SmsService).useValue(sms);
  const moduleRef = await builder.compile();
  // Better Auth reads raw request bodies; its module re-adds the parsers for other routes.
  const app = configureApp(moduleRef.createNestApplication({ bodyParser: false }));
  await app.init();
  current = app;
  return app;
}

/** Direct database access, for arranging test data the API cannot create yet. */
export function testDb(): PrismaClient {
  return createPrismaClient();
}

/** Each test file starts from an empty database. */
export async function resetDatabase(db: PrismaClient) {
  // Notifications are sent just after a request returns: let the last test's finish first, or
  // they write into tables being emptied (and can deadlock with the emptying).
  await current?.get(NotificationSender).settle();
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await db.$executeRawUnsafe(
      `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`,
    );
  }
}
