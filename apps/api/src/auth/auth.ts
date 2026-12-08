import type { PrismaClient } from '@galopia/db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { Locale, MailService } from '../mail/mail.service.js';

const WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';

/** The language of the page that asked for an email, read from the link it will return to. */
function localeOf(url: string): Locale {
  const callback = new URL(url).searchParams.get('callbackURL') ?? '';
  const first = callback.startsWith('http')
    ? new URL(callback).pathname.split('/')[1]
    : callback.split('/')[1];
  return first === 'fr' || first === 'ar' ? first : 'en';
}

/**
 * Sign-in for Galopia (decision: Better Auth inside the API, tables in our Postgres).
 * Browsers reach it through the web app, which forwards /api/auth/* here, so cookies belong
 * to the web app's address and links in emails point at it.
 */
export function createAuth(db: PrismaClient, mail: MailService) {
  return betterAuth({
    appName: 'Galopia',
    baseURL: WEB_URL,
    basePath: '/api/auth',
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [WEB_URL],
    database: prismaAdapter(db, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => mail.sendPasswordReset(user.email, url, localeOf(url)),
    },
  });
}
