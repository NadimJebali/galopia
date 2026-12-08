'use server';

import { hasLocale } from 'next-intl';
import { redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { apiAsVisitor, type CourseInput, type EventInput } from '@/lib/api/client';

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
  return redirect({ href: '/organiser', locale: known(locale) });
}

const known = (locale: string) =>
  hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;

/** Saves an endurance competition's course and rules, then returns to its event's form. */
export async function saveCourse(
  locale: string,
  eventId: string,
  competitionId: string,
  input: CourseInput,
): Promise<{ error: 'invalid' | 'generic'; message?: string }> {
  const api = await apiAsVisitor();
  const { response, error } = await api.PUT(
    '/organiser/events/{id}/competitions/{competitionId}/course',
    {
      params: { path: { id: eventId, competitionId } },
      body: input,
    },
  );
  if (!response.ok) {
    const message = (error as { message?: string } | undefined)?.message;
    return response.status === 400 ? { error: 'invalid', message } : { error: 'generic' };
  }
  return redirect({ href: `/organiser/events/${eventId}`, locale: known(locale) });
}
