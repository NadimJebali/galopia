import { spawnSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const grantAdmin = (who: string) =>
  spawnSync('pnpm', ['--silent', '--filter', '@galopia/db', 'grant-admin', who], {
    env: process.env,
    encoding: 'utf8',
  });

describe('pnpm db:grant-admin <email or phone>', () => {
  let app: INestApplication;
  const db = testDb();

  beforeAll(async () => {
    await resetDatabase(db);
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('makes an existing account an admin, found by email or by phone number', async () => {
    const email = `first-admin-${Date.now()}@example.com`;
    const res = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', WEB)
      .send({ name: 'First Admin', email, password: 'saddle-up-42' })
      .expect(200);
    const cookie = res.get('Set-Cookie')!;
    const role = async () =>
      (await request(app.getHttpServer()).get('/api/auth/get-session').set('Cookie', cookie)).body
        .user.role;

    const run = grantAdmin(email);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('First Admin is now an admin');
    expect(await role()).toBe('fan,admin');

    await db.user.update({ where: { email }, data: { phoneNumber: '+21620304050', role: 'fan' } });
    expect(grantAdmin('+216 20 304 050').status).toBe(0);
    expect(await role()).toBe('fan,admin');
  });

  it('refuses an address no account uses', () => {
    const run = grantAdmin('nobody@example.com');
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('No account uses nobody@example.com');
  });
});
