/**
 * A name no other test will make at the same moment: tests run in parallel, and two of them can
 * start within the same millisecond, so a timestamp alone is not enough.
 */
export const uniqueName = (name: string) =>
  `${name} ${Date.now()}${Math.random().toString(36).slice(2, 6)}`;

/** What uniqueName adds to a name: a test-made event's name matches it, a sample event's doesn't. */
export const MADE_BY_A_TEST = /\d{13}[a-z0-9]{4}/;
