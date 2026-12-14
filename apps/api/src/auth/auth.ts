import type { PrismaClient } from '@galopia/db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware, getIP } from 'better-auth/api';
import { phoneNumber } from 'better-auth/plugins';
import type { Locale, MailService } from '../mail/mail.service.js';
import type { SmsService } from '../sms/sms.service.js';
import { claimPhoneCode } from './phone-code-limits.js';

/** Where the web app is served; links in messages point here. */
export const WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';

/** Tunisian numbers only: +216 and 8 digits, no spaces (the web app removes them). */
export const isTunisianNumber = (value: string) => /^\+216\d{8}$/.test(value);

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
export function createAuth(db: PrismaClient, mail: MailService, sms: SmsService) {
  return betterAuth({
    appName: 'Galopia',
    baseURL: WEB_URL,
    basePath: '/api/auth',
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [WEB_URL],
    database: prismaAdapter(db, { provider: 'postgresql' }),
    user: {
      additionalFields: {
        // Read by the @Roles() guard; never taken from sign-up or profile forms.
        role: { type: 'string', required: false, defaultValue: 'fan', input: false },
      },
    },
    advanced: {
      // Reset emails and texted codes go out after the answer, never before it: a slow mail
      // server can't hold a request up, and how long one takes never shows whether an address
      // has an account. The API is a long-running server, so the sends simply carry on; a failed
      // one is logged by Better Auth.
      backgroundTasks: { handler: () => {} },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => mail.sendPasswordReset(user.email, url, localeOf(url)),
    },
    plugins: [
      // Sign-in with a texted six-digit code: the first code for a number creates its account.
      // Codes last five minutes and allow three tries (the plugin's defaults).
      phoneNumber({
        phoneNumberValidator: isTunisianNumber,
        sendOTP: ({ phoneNumber, code }) =>
          sms.send(phoneNumber, `Galopia: ${code} is your sign-in code. It expires in 5 minutes.`),
        signUpOnVerification: {
          // Accounts need an email; this reserved domain can never receive mail.
          getTempEmail: (number) => `${number.slice(1)}@phone.galopia.invalid`,
        },
      }),
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const number: unknown = ctx.body?.phoneNumber;
        if (ctx.path !== '/phone-number/send-otp' || typeof number !== 'string') return;
        if (!isTunisianNumber(number)) return; // the plugin answers INVALID_PHONE_NUMBER
        await claimPhoneCode(
          db,
          number,
          ctx.request ? getIP(ctx.request, ctx.context.options) : null,
        );
      }),
    },
  });
}
