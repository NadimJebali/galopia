'use client';

import { inferAdditionalFields, phoneNumberClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/**
 * Sign-in calls from the browser. They go to /api/auth on this app's own address, which
 * forwards them to the API (src/app/api/auth). This is the one API family that is not
 * part of the OpenAPI client: Better Auth ships its own typed client.
 */
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [
    phoneNumberClient(),
    // Roles, set by admins only: "fan", "fan,organiser", …
    inferAdditionalFields({ user: { role: { type: 'string', required: false, input: false } } }),
  ],
});

/** Error codes from the API, mapped to the messages under "auth.errors". */
export function authErrorKey(code: string | undefined) {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'wrongCredentials';
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
    case 'USER_ALREADY_EXISTS':
      return 'emailTaken';
    case 'PASSWORD_TOO_SHORT':
      return 'passwordShort';
    case 'INVALID_EMAIL':
    case 'VALIDATION_ERROR':
      return 'email';
    case 'INVALID_TOKEN':
      return 'resetExpired';
    case 'INVALID_PHONE_NUMBER':
      return 'phone';
    case 'INVALID_OTP':
      return 'codeWrong';
    case 'OTP_EXPIRED':
      return 'codeExpired';
    case 'TOO_MANY_ATTEMPTS':
      return 'tooManyAttempts';
    case 'TOO_MANY_CODES':
      return 'tooManyCodes';
    default:
      return 'generic';
  }
}

export const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
