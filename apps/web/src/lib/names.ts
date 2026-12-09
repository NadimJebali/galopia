import type { Locale } from '@/i18n/routing';

/** Sorted by name as it reads in the page's language (the API sorts by the Latin name). */
export const byName = <T extends { name: Record<Locale, string> }>(items: T[], locale: Locale) =>
  items.toSorted((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
