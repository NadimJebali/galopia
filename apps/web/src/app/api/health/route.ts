import { connection } from 'next/server';
import { api } from '@/lib/api/client';

/**
 * For uptime checks: OK only when the API answers too, since the API itself isn't reachable from
 * the internet (docs/launch-checklist.md, items 2 and 12).
 */
export async function GET() {
  await connection();
  const { response } = await api
    .GET('/health', { signal: AbortSignal.timeout(5_000) })
    .catch(() => ({ response: null }));
  const ok = Boolean(response?.ok);
  return Response.json(
    { status: ok ? 'ok' : 'unavailable' },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
