'use server';

import { refresh } from 'next/cache';
import { apiAsVisitor, type GateRecordInput, type GateRecordReceipt } from '@/lib/api/client';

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

/**
 * Sends records made at the official's gate; each comes back stored, duplicate or rejected, with
 * the server's time for the phone to set its clock by.
 */
export async function recordAtGate(
  competitionId: string,
  gateId: string,
  records: GateRecordInput[],
): Promise<GateRecordReceipt | 'failed'> {
  const api = await apiAsVisitor();
  const { data } = await api.POST('/official/competitions/{competitionId}/gates/{gateId}/records', {
    params: { path: { competitionId, gateId } },
    body: { records },
  });
  if (!data) return 'failed';
  refresh();
  return data;
}

/** The server's time, for an official's phone with nothing to send to set its clock by. */
export async function serverClock(): Promise<{ serverTime: string }> {
  return { serverTime: new Date().toISOString() };
}
