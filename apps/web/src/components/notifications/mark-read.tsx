'use client';

import { useEffect } from 'react';
import { markRead } from '@/app/[locale]/notifications/actions';
import { READ_EVENT } from './bell';

/**
 * Marks the list read once it is shown, then tells the bell, so its count drops at once. It runs
 * in the browser, not while the page is drawn: a prefetch or a crawler fetching the page would
 * otherwise read the visitor's news unseen.
 */
export function MarkRead({ upTo }: { upTo: string }) {
  useEffect(() => {
    void markRead(upTo).then(() => window.dispatchEvent(new Event(READ_EVENT)));
  }, [upTo]);
  return null;
}
