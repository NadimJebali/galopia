import { spawnSync } from 'node:child_process';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, testDb } from './support/app.js';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const demoAccounts = (env: Record<string, string> = {}) =>
  spawnSync('pnpm', ['--silent', '--filter', '@galopia/db', 'demo-accounts'], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });

describe('pnpm db:demo-accounts', () => {
  let app: INestApplication;
  const db = testDb();
  const signIn = (email: string, password: string) =>
    request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', WEB)
      .send({ email, password });

  beforeAll(async () => {
    await resetDatabase(db);
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  it('refuses to run in production, where a known password would be a way in', async () => {
    const run = demoAccounts({ NODE_ENV: 'production' });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('not in production');
    expect(await db.user.count({ where: { email: { endsWith: '@galopia.local' } } })).toBe(0);
  });

  it('makes one account per role, named after it, with the password 123456789', async () => {
    const run = demoAccounts();
    expect(run.status, run.stderr).toBe(0);
    for (const [role, roles] of [
      ['fan', 'fan'],
      ['rider', 'fan,rider'],
      ['owner', 'fan,owner'],
      ['organiser', 'fan,organiser'],
      ['official', 'fan,official'],
      ['admin', 'fan,admin'],
    ]) {
      const res = await signIn(`${role}@galopia.local`, '123456789').expect(200);
      expect(res.body.user).toMatchObject({ email: `${role}@galopia.local`, role: roles });
    }
    await signIn('admin@galopia.local', 'wrong-password').expect(401);
  });

  it('can run again: the accounts are reset to their role and password, not duplicated', async () => {
    await db.user.update({ where: { email: 'rider@galopia.local' }, data: { role: 'fan' } });
    const run = demoAccounts();
    expect(run.status, run.stderr).toBe(0);
    expect(await db.user.count({ where: { email: { endsWith: '@galopia.local' } } })).toBe(6);
    const res = await signIn('rider@galopia.local', '123456789').expect(200);
    expect(res.body.user.role).toBe('fan,rider');
  });
});
