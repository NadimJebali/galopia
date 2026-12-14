'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useLiveStandings } from '@/components/live/use-live-standings';
import type { Standings } from '@/lib/api/client';

type LiveRide = { standings: Standings; reconnecting: boolean; slug: string };

const Context = createContext<LiveRide | null>(null);

/**
 * The ride on the home page's stage, kept live from one stream for everything on the page that
 * shows it: the stage, the short timing table and the horses followed.
 */
export function LiveRideProvider({
  standings,
  slug,
  children,
}: {
  standings: Standings;
  /** The event's address name. */
  slug: string;
  children: ReactNode;
}) {
  const live = useLiveStandings(standings);
  return <Context.Provider value={{ ...live, slug }}>{children}</Context.Provider>;
}

/** The ride on the stage, or null when no ride is live. */
export const useLiveRide = () => useContext(Context);
