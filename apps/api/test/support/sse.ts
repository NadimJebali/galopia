/** One Server-Sent Event as a browser's EventSource would see it. */
export type ServerEvent = { id: string | null; event: string; data: string };

/**
 * Opens a Server-Sent Events stream the way an EventSource does, sending `Last-Event-ID` when
 * resuming. `next()` waits for the next event, or gives null if none comes within the time.
 */
export async function openStream(url: string, lastEventId?: string) {
  const controller = new AbortController();
  const res = await fetch(url, {
    headers: { accept: 'text/event-stream', ...(lastEventId && { 'last-event-id': lastEventId }) },
    signal: controller.signal,
  });
  const queue: ServerEvent[] = [];
  let wake = null as (() => void) | null;

  if (res.ok && res.body) {
    void (async () => {
      let buffer = '';
      try {
        for await (const chunk of res.body!.pipeThrough(new TextDecoderStream())) {
          buffer += chunk;
          let end: number;
          while ((end = buffer.indexOf('\n\n')) !== -1) {
            const block = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const event: ServerEvent = { id: null, event: 'message', data: '' };
            const data: string[] = [];
            for (const line of block.split('\n')) {
              if (!line || line.startsWith(':')) continue;
              const colon = line.indexOf(':');
              const field = colon === -1 ? line : line.slice(0, colon);
              const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
              if (field === 'id') event.id = value;
              else if (field === 'event') event.event = value;
              else if (field === 'data') data.push(value);
            }
            if (!data.length) continue;
            event.data = data.join('\n');
            queue.push(event);
            wake?.();
          }
        }
      } catch {
        // closed by the test
      }
    })();
  }

  async function next(timeoutMs = 5000): Promise<ServerEvent | null> {
    const deadline = Date.now() + timeoutMs;
    while (!queue.length) {
      const left = deadline - Date.now();
      if (left <= 0) return null;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, left);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      wake = null;
    }
    return queue.shift()!;
  }

  return {
    status: res.status,
    contentType: res.headers.get('content-type'),
    next,
    close: () => controller.abort(),
  };
}
