'use server';

import { apiAsVisitor, type NotificationSettings } from '@/lib/api/client';

/** How many notifications the signed-in visitor hasn't read; null when it can't be told. */
export async function unreadCount(): Promise<number | null> {
  const api = await apiAsVisitor();
  const { data } = await api.GET('/me/notifications/unread').catch(() => ({ data: undefined }));
  return data?.count ?? null;
}

/** Marks the visitor's notifications read up to the moment of the newest one shown. */
export async function markRead(upTo: string) {
  const api = await apiAsVisitor();
  await api.POST('/me/notifications/read', { body: { upTo } }).catch(() => null);
}

/** Saves which kinds of notification the visitor wants; false if it couldn't be saved. */
export async function saveNotificationSettings(settings: NotificationSettings) {
  const api = await apiAsVisitor();
  const { response } = await api
    .PUT('/me/notification-settings', { body: settings })
    .catch(() => ({ response: null }));
  return Boolean(response?.ok);
}
