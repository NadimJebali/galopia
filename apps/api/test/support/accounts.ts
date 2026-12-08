import type { PrismaClient } from '@galopia/db';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';

/**
 * Signs up an account and returns its session cookie. A role is arranged in the database:
 * the first admin is made from the command line, not through the API.
 */
export async function account(
  app: INestApplication,
  db: PrismaClient,
  name: string,
  role?: string,
) {
  const email = `${name.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  const res = await request(app.getHttpServer())
    .post('/api/auth/sign-up/email')
    .set('Origin', WEB)
    .send({ name, email, password: 'saddle-up-42' })
    .expect(200);
  if (role) await db.user.update({ where: { id: res.body.user.id }, data: { role } });
  return { id: res.body.user.id as string, email, cookie: res.get('Set-Cookie')! };
}

/** Tunisia's date N days from today. */
export const day = (n: number) =>
  new Date(Date.now() + 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
