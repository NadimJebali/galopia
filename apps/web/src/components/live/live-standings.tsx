'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import type { Standings } from '@/lib/api/client';
import { LiveTiming } from './live-timing';

/** How long to wait before opening the stream again after it was refused (a server restart). */
const RETRY_MS = 5_000;

/**
 * The live timing table, kept up to date from the competition's stream while it isn't closed:
 * it starts from the standings the page was rendered with, and each update replaces them. A
 * lost connection shows quietly as "Reconnecting" while the browser tries again.
 */
export function LiveStandings({
  standings: initial,
  ...props
}: Omit<ComponentProps<typeof LiveTiming>, 'reconnecting'>) {
  const [latest, setLatest] = useState<Standings | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const competitionId = initial.competitionId;
  const closed = (latest ?? initial).status === 'CLOSED';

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

  return <LiveTiming {...props} standings={latest ?? initial} reconnecting={reconnecting} />;
}
