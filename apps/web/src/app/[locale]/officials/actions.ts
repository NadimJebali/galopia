'use server';

import { refresh } from 'next/cache';
import { apiAsVisitor } from '@/lib/api/client';

/** Accepts an invitation to the signed-in visitor's number. */
export async function acceptAssignment(id: string): Promise<'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.POST('/me/assignments/{id}/accept', {
    params: { path: { id } },
  });
  if (!response.ok) return 'failed';
  refresh();
  return null;
}
