/**
 * A name no other test will make at the same moment: tests run in parallel, and two of them can
 * start within the same millisecond, so a timestamp alone is not enough.
 */
export const uniqueName = (name: string) =>
  `${name} ${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
