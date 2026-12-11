'use client';

import { Bell } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { unreadCount } from '@/app/[locale]/notifications/actions';
import { Link, usePathname } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

/** Sent by the notifications page once it has marked what it shows as read. */
export const READ_EVENT = 'galopia:notifications-read';

/**
 * The bell, for a signed-in visitor, with how many notifications are unread. The count is asked
 * again on each page, every minute while the tab is in view, and once the list has been read.
 */
export function NotificationBell() {
  const { data } = authClient.useSession();
  if (!data) return null;
  return <SignedInBell />;
}

function SignedInBell() {
  const t = useTranslations('notifications');
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const update = () => {
      if (document.visibilityState !== 'visible') return;
      void unreadCount().then((n) => {
        if (alive && n !== null) setCount(n);
      });
    };
    update();
    const timer = setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener(READ_EVENT, update);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener(READ_EVENT, update);
    };
  }, [pathname]);

  const unread = count ?? 0;
  return (
    <Link
      href="/notifications"
      aria-label={unread ? t('bellUnread', { count: unread }) : t('title')}
      className="relative grid size-9 place-items-center rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      <Bell aria-hidden="true" className="size-4" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute -end-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground tabular-nums"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
