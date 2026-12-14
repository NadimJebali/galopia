import type { MouseEvent } from 'react';

/**
 * Opens a rider's panel at once. The page already holds everything the panel shows, so a plain
 * click on a link to the page that is showing changes the address in place, with no trip to the
 * server: on a venue's mobile signal that trip can take seconds. Any other click (a new tab,
 * another page) goes on as an ordinary link.
 */
export function selectInPlace(event: MouseEvent<Element>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  // getAttribute, since a link inside the course track's SVG has no plain href property.
  const href = event.currentTarget.getAttribute('href');
  if (!href) return;
  const url = new URL(href, window.location.href);
  if (url.pathname !== window.location.pathname) return;
  event.preventDefault();
  window.history.pushState(null, '', url.search + url.hash);
}
