'use client';

import { useEffect, useState } from 'react';
import type { Standings } from '@/lib/api/client';

/** How long to wait before opening the stream again after it was refused (a server restart). */
const RETRY_MS = 5_000;

/**
 * A competition's standings, kept up to date from its stream while it isn't closed: it starts
 * from the standings the page was rendered with, and each update replaces them. `reconnecting`
 * is true while a lost connection is being made again.
 */
export function useLiveStandings(initial: Standings) {
  const [latest, setLatest] = useState<Standings | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const competitionId = initial.competitionId;
  const standings = latest?.competitionId === competitionId ? latest : initial;
  const closed = standings.status === 'CLOSED';

  useEffect(() => {
    if (closed) return; // final results don't change
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let lastEventId = '';
    const open = () => {
      const resume = lastEventId ? `?lastEventId=${encodeURIComponent(lastEventId)}` : '';
      source = new EventSource(`/api/competitions/${competitionId}/stream${resume}`);
      source.addEventListener('standings', (e) => {
        const update = e as MessageEvent<string>;
        lastEventId = update.lastEventId;
        setLatest(JSON.parse(update.data) as Standings);
        setReconnecting(false);
      });
      source.onopen = () => setReconnecting(false);
      source.onerror = () => {
        setReconnecting(true);
        // A dropped connection the browser retries by itself, from the last update it saw;
        // one that was refused it gives up on, so the page opens a new one.
        if (source?.readyState === EventSource.CLOSED) retry = setTimeout(open, RETRY_MS);
      };
    };
    open();
    return () => {
      clearTimeout(retry);
      source?.close();
    };
  }, [competitionId, closed]);

  return { standings, reconnecting };
}
