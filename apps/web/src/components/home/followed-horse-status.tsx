'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatDuration } from '@/lib/durations';
import { useLiveRide } from './live-ride';

/**
 * How a followed horse is doing in the ride on the stage ("Live · 2nd · +4:12"), or `otherwise`
 * when it isn't in it.
 */
export function FollowedHorseStatus({
  horseId,
  otherwise,
}: {
  horseId: string;
  otherwise: ReactNode;
}) {
  const ride = useLiveRide();
  const t = useTranslations('home');
  const te = useTranslations('eventPage');
  const ts = useTranslations('event.status');
  const r = ride?.standings.standings.find((s) => s.entry.horse.id === horseId);
  if (!r) return otherwise;
  const where =
    r.state === 'OUT'
      ? te('out')
      : r.state === 'NOT_STARTED'
        ? te('notStarted')
        : [
            r.position !== null && t('place', { pos: r.position }),
            r.state === 'ON_HOLD'
              ? te('onHold')
              : r.position === 1
                ? te('leader')
                : r.gapMs !== null && (
                    <bdi key="gap" dir="ltr">
                      +{formatDuration(r.gapMs)}
                    </bdi>
                  ),
          ].filter(Boolean);
  return (
    <>
      <span className="font-bold text-live-text">{ts('LIVE')}</span>
      {[where].flat().map((part, i) => (
        <span key={i}> · {part}</span>
      ))}
    </>
  );
}
