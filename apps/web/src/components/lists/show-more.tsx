'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { morePage, type ListQuery } from '@/app/[locale]/list-actions';
import type { Locale } from '@/i18n/routing';
import type { HorsePage, RiderPage } from '@/lib/api/client';

/**
 * A list's pages: the first as the page rendered it, and each next one on "Show more". Focus
 * moves to the first new item, so a keyboard user carries on where the list grew.
 */
export function usePages<P extends HorsePage | RiderPage>(
  list: 'horses' | 'riders',
  first: P,
  query: ListQuery,
  locale: Locale,
) {
  const [items, setItems] = useState(first.items as P['items']);
  const [next, setNext] = useState(first.next);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [focus, setFocus] = useState<number | null>(null);
  const container = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus === null) return;
    container.current?.querySelectorAll<HTMLElement>('[data-item] a')[focus]?.focus();
  }, [focus]);
  const more = () =>
    next !== null &&
    startTransition(async () => {
      const page = await morePage(list, query, next, locale);
      setFailed(!page);
      if (!page) return;
      setFocus(items.length);
      setItems([...items, ...page.items] as P['items']);
      setNext(page.next);
    });
  return { items, next, failed, pending, more, container };
}

export function ShowMore({
  label,
  shown,
  total,
  failed,
  pending,
  onClick,
}: {
  label: string;
  shown: number;
  total: number;
  failed: boolean;
  pending: boolean;
  onClick: () => void;
}) {
  const t = useTranslations('lists');
  return (
    <div className="mt-4 grid justify-items-center gap-2">
      <p aria-live="polite" className="text-[13.5px] text-muted-foreground">
        {t('shown', { shown, total })}
        {failed && (
          <span role="alert" className="block font-semibold text-live-text">
            {t('failed')}
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending}
        className="h-10 rounded-md border bg-card px-5 text-[14px] font-bold hover:bg-accent disabled:opacity-60"
      >
        {label}
      </button>
    </div>
  );
}
