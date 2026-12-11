'use server';

import { refresh } from 'next/cache';
import { apiAsVisitor } from '@/lib/api/client';

/** Gives or takes the organiser role, as the signed-in admin; the API checks they are one. */
export async function setOrganiser(userId: string, grant: boolean): Promise<'failed' | null> {
  const api = await apiAsVisitor();
  const options = { params: { path: { userId, role: 'organiser' as const } } };
  const { response } = grant
    ? await api.PUT('/admin/users/{userId}/roles/{role}', options)
    : await api.DELETE('/admin/users/{userId}/roles/{role}', options);
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

/**
 * Reopens a closed competition, as the signed-in admin: its results are withdrawn and timing
 * reopens. Answers 'conflict' when it isn't closed any more.
 */
export async function reopenCompetition(
  competitionId: string,
): Promise<'conflict' | 'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.POST('/admin/competitions/{id}/reopen', {
    params: { path: { id: competitionId } },
  });
  if (response.status === 409) return 'conflict';
  if (!response.ok) return 'failed';
  refresh();
  return null;
}
