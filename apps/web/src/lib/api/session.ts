import 'server-only';
import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { hasRole, type Role } from '@/lib/roles';

type SessionUser = { id: string; name: string; role: string; phoneNumber?: string | null };

/** The signed-in visitor, read from the API with their session cookie; null when signed out. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  // Sign-in is Better Auth's own API, outside the OpenAPI client.
  const res = await fetch(
    `${process.env.API_URL ?? 'http://localhost:3001'}/api/auth/get-session`,
    {
      headers: { cookie },
      cache: 'no-store',
    },
  );
  const body = res.ok ? ((await res.json()) as { user?: SessionUser } | null) : null;
  return body?.user ?? null;
}

/**
 * For pages behind a role: sends a signed-out visitor to sign in, and tells the caller
 * whether the signed-in one may see the page. The API checks again on every call.
 */
export async function requireRole(role: Role): Promise<SessionUser | 'forbidden'> {
  const user = await getSessionUser();
  if (!user) return redirect({ href: '/sign-in', locale: await getLocale() });
  return hasRole(user.role, role) ? user : 'forbidden';
}

/**
 * For pages for any signed-in visitor: sends a signed-out one to sign in, then back here.
 * `method: 'phone'` opens sign-in on the texted code.
 */
export async function requireSignIn(next: string, method?: 'phone'): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user) return user;
  return redirect({
    href: { pathname: '/sign-in', query: { next, ...(method && { method }) } },
    locale: await getLocale(),
  });
}
