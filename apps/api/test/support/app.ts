import { createPrismaClient, type PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';

/** The whole API, as main.ts builds it, against the test database. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  // Better Auth reads raw request bodies; its module re-adds the parsers for other routes.
  const app = configureApp(moduleRef.createNestApplication({ bodyParser: false }));
  await app.init();
  return app;
}

/** Direct database access, for arranging test data the API cannot create yet. */
export function testDb(): PrismaClient {
  return createPrismaClient();
}

/** Each test file starts from an empty database. */
export async function resetDatabase(db: PrismaClient) {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await db.$executeRawUnsafe(
      `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`,
    );
  }
}
