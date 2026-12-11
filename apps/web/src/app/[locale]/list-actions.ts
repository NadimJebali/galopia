'use server';

import type { Locale } from '@/i18n/routing';
import { api, type HorsePage, type RiderPage } from '@/lib/api/client';

export type ListQuery = Record<string, string>;

/** The next page of the horses or riders list, in name order for the page's language. */
export async function morePage(
  list: 'horses' | 'riders',
  query: ListQuery,
  offset: number,
  locale: Locale,
): Promise<HorsePage | RiderPage | null> {
  const params = { query: { ...query, lang: locale, offset } };
  const { data } = await (
    list === 'horses' ? api.GET('/horses', { params }) : api.GET('/riders', { params })
  ).catch(() => ({ data: undefined }));
  return data ?? null;
}
