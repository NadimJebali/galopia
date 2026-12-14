'use client';

import { useSearchParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { LiveTiming } from './live-timing';
import { useLiveStandings } from './use-live-standings';

/**
 * The live timing table, kept up to date from the competition's stream while it isn't closed.
 * A lost connection shows quietly as "Reconnecting" while the browser tries again. The rider
 * whose panel is open is the one in the address, which selecting a rider changes in place.
 */
export function LiveStandings({
  standings: initial,
  ...props
}: Omit<ComponentProps<typeof LiveTiming>, 'reconnecting' | 'selected'>) {
  const { standings, reconnecting } = useLiveStandings(initial);
  const selected = useSearchParams().get('entry') ?? undefined;
  return (
    <LiveTiming {...props} standings={standings} selected={selected} reconnecting={reconnecting} />
  );
}
