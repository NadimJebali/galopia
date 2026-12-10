import 'server-only';

/**
 * Forwards a competition's live standings stream (Server-Sent Events) from the API, so the
 * browser only ever talks to this app. The API's address is read per request (API_URL).
 *
 * The last update a client saw comes as the Last-Event-ID header when its EventSource
 * reconnects by itself, or as `?lastEventId=` when the page opens a new one.
 */
export async function forwardStandingsStream(request: Request, id: string): Promise<Response> {
  const lastEventId =
    request.headers.get('last-event-id') ?? new URL(request.url).searchParams.get('lastEventId');
  let upstream: Response;
  try {
    upstream = await fetch(
      new URL(
        `/competitions/${encodeURIComponent(id)}/stream`,
        process.env.API_URL ?? 'http://localhost:3001',
      ),
      {
        headers: {
          accept: 'text/event-stream',
          ...(lastEventId && { 'last-event-id': lastEventId }),
        },
        signal: request.signal, // the browser leaving closes the stream to the API too
        cache: 'no-store',
      },
    );
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  }
  return new Response(upstream.body, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no', // a proxy in front must pass each event on at once
    },
  });
}
