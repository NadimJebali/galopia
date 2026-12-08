import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

/**
 * English is the default for new visitors (a product decision), so the browser's
 * Accept-Language is ignored; a language the visitor chose is remembered by next-intl's cookie.
 */
export default function proxy(request: NextRequest) {
  request.headers.delete('accept-language');
  return intl(request);
}

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
