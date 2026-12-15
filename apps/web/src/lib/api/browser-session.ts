'use client';

import { useEffect, useSyncExternalStore } from 'react';

/** The signed-in visitor, as the header needs them; null when signed out. */
export type Session = {
  user: { name: string; email: string; phoneNumber?: string | null; role?: string | null };
} | null;

// The header reads the session with a plain request rather than Better Auth's client, which
// every page would otherwise download (see docs/decisions.md, performance budgets). Sign-in
// forms keep using that client, and call sessionChanged() once signed in.
let current: Session | undefined;
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** Reads the session again, for every component showing it: after signing in, for one. */
export function sessionChanged() {
  reading ??= fetch('/api/auth/get-session', { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<Session>) : null))
    .catch(() => current ?? null)
    .then((session) => {
      current = session;
      reading = null;
      changed();
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The signed-in visitor: undefined until first read, then null or the session. It is read again
 * when the tab comes back into view, in case it was signed out elsewhere.
 */
export function useSession(): Session | undefined {
  useEffect(() => {
    if (current === undefined) sessionChanged();
    const visible = () => document.visibilityState === 'visible' && sessionChanged();
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => undefined,
  );
}

/** Signs the visitor out; the header shows it at once. */
export async function signOut() {
  await fetch('/api/auth/sign-out', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  current = null;
  changed();
}
