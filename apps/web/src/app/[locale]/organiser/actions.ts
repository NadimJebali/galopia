'use server';

import { hasLocale } from 'next-intl';
import { redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { apiAsVisitor, type EventInput } from '@/lib/api/client';

/**
 * Creates the event (no id) or saves its changes, as the signed-in visitor: the API checks
 * their role, that the event is theirs, and the input. On success, back to their events.
 * The page passes its language: server actions can't read it from the address (root params).
 */
export async function saveEvent(
  locale: string,
  id: string | null,
  input: EventInput,
): Promise<{ error: 'forbidden' | 'generic' }> {
  const api = await apiAsVisitor();
  const { response } = id
    ? await api.PUT('/organiser/events/{id}', { params: { path: { id } }, body: input })
    : await api.POST('/organiser/events', { body: input });
  if (!response.ok) {
    return { error: response.status === 401 || response.status === 403 ? 'forbidden' : 'generic' };
  }
  return redirect({
    href: '/organiser',
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  });
}
