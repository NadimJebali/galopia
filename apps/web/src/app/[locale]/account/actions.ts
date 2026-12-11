'use server';

import { refresh } from 'next/cache';
import { apiAsVisitor } from '@/lib/api/client';

export type FollowKind = 'event' | 'horse' | 'rider';

/**
 * Follows or stops following an event, horse or rider, as the signed-in visitor. Answers
 * 'limit' when they follow as many things as an account can.
 */
export async function setFollow(
  kind: FollowKind,
  id: string,
  follow: boolean,
): Promise<'limit' | 'failed' | null> {
  const api = await apiAsVisitor();
  const options = { params: { path: { kind, id } } };
  const { response } = follow
    ? await api.PUT('/me/follows/{kind}/{id}', options)
    : await api.DELETE('/me/follows/{kind}/{id}', options);
  if (response.status === 409) return 'limit';
  if (!response.ok) return 'failed';
  refresh();
  return null;
}
