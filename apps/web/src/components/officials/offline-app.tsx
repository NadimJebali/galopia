'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';

/** Whether this page and what it needs are kept for use with no signal. */
let ready = false;
const listeners = new Set<() => void>();
const setReady = (value: boolean) => {
  ready = value;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useOfflineReady = () =>
  useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );

/** Whether the phone has a connection. */
const subscribeOnline = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};
export const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

/**
 * Installs the service worker (public/sw.js) and asks it to keep each officials' page as it is
 * visited, with every script, style and font that page loaded, so the app opens with no signal.
 */
export function OfflineApp({ manifest }: { manifest: string }) {
  const pathname = usePathname();
  useEffect(() => {
    // In development, scripts change under the same URLs: a cache would serve stale code.
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let current = true;
    setReady(false);
    (async () => {
      await navigator.serviceWorker.register('/sw.js');
      const worker = (await navigator.serviceWorker.ready).active;
      if (!worker || !current || !navigator.onLine) return;
      const files = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
      const icons = ['/officials/icon-192.png', '/officials/icon-512.png'];
      const channel = new MessageChannel();
      const kept = new Promise<boolean>((resolve) => {
        channel.port1.onmessage = (e) => resolve(e.data === true);
      });
      // The start page too, as it is now: it was likely kept before signing in or accepting.
      const start = manifest.replace(/\/manifest\.webmanifest$/, '');
      const urls = [...new Set([location.href, `${location.origin}${start}`])];
      worker.postMessage({ type: 'keep', urls: [...urls, manifest, ...icons, ...files] }, [
        channel.port2,
      ]);
      if ((await kept) && current) setReady(true);
    })().catch(() => {});
    return () => {
      current = false;
    };
  }, [pathname, manifest]);
  return null;
}
