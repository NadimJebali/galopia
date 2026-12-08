import 'server-only';

/**
 * Forwards the browser's sign-in calls (/api/auth/*) to the API, so sign-in cookies belong to
 * this app's address. The API's address is read per request (API_URL), not fixed at build time.
 */
export async function forwardToAuth(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(
    incoming.pathname + incoming.search,
    process.env.API_URL ?? 'http://localhost:3001',
  );

  const headers = new Headers(request.headers);
  headers.delete('host');
  // The API limits sign-in codes per client address, read from X-Forwarded-For. Only the last
  // entry is trustworthy: the one added by the proxy in front of this app (or by Next itself).
  // Earlier entries are whatever the browser claimed, so the API gets the last one alone.
  const client = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (client) headers.set('x-forwarded-for', client);
  else headers.delete('x-forwarded-for');
  const response = await fetch(target, {
    method: request.method,
    headers,
    body:
      request.method === 'GET' || request.method === 'HEAD'
        ? undefined
        : await request.arrayBuffer(),
    redirect: 'manual', // reset links answer with a redirect the browser must follow itself
  });

  const out = new Headers(response.headers);
  out.delete('content-encoding'); // fetch has already decoded the body
  out.delete('content-length');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}
