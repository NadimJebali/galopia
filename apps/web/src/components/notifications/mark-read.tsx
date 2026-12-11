'use client';

import { useEffect } from 'react';
import { READ_EVENT } from './bell';

/** Tells the bell the list was read, so its count drops at once. */
export function TellBellRead() {
  useEffect(() => {
    window.dispatchEvent(new Event(READ_EVENT));
  }, []);
  return null;
}
