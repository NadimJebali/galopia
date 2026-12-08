import type { APIRequestContext } from '@playwright/test';
import { db } from './db';
import { WEB_PORT } from './env';

/**
 * Creates an account through the API, as the sign-up page would, and leaves the request's
 * context (a page's, if given page.request) signed in as it. `role` is arranged in the database:
 * only an admin can grant roles in the app.
 */
export async function signUpAs(request: APIRequestContext, name: string, role?: string) {
  const email = `${name.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  if (role) {
    // Sign up first, then set the role, so the session reads it.
    await post(request, name, email);
    await db.query('UPDATE "User" SET role = $1 WHERE email = $2', [role, email]);
  } else {
    await post(request, name, email);
  }
  return { name, email };
}

async function post(request: APIRequestContext, name: string, email: string) {
  const res = await request.post('/api/auth/sign-up/email', {
    headers: { Origin: `http://localhost:${WEB_PORT}` },
    data: { name, email, password: 'saddle-up-42' },
  });
  if (!res.ok()) throw new Error(`Sign-up failed: ${res.status()} ${await res.text()}`);
}
