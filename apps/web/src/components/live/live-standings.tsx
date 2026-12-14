'use client';

import type { ComponentProps } from 'react';
import { LiveTiming } from './live-timing';
import { useLiveStandings } from './use-live-standings';

/**
 * The live timing table, kept up to date from the competition's stream while it isn't closed.
 * A lost connection shows quietly as "Reconnecting" while the browser tries again.
 */
export function LiveStandings({
  standings: initial,
  ...props
}: Omit<ComponentProps<typeof LiveTiming>, 'reconnecting'>) {
  const { standings, reconnecting } = useLiveStandings(initial);
  return <LiveTiming {...props} standings={standings} reconnecting={reconnecting} />;
}
