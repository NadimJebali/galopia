'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ListQuery } from '@/app/[locale]/list-actions';
import type { Locale } from '@/i18n/routing';
import type { HorsePage } from '@/lib/api/client';
import { HorseCard } from './horse-card';
import { ShowMore, usePages } from './show-more';

/** The horses list, 30 at a time. */
export function HorseList({ first, query }: { first: HorsePage; query: ListQuery }) {
  const t = useTranslations('horses');
  const locale = useLocale() as Locale;
  const { items, next, failed, pending, more, container } = usePages(
    'horses',
    first,
    query,
    locale,
  );
  return (
    <>
      <ul
        ref={container as React.RefObject<HTMLUListElement>}
        className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3"
      >
        {items.map((horse) => (
          <li key={horse.id} data-item>
            <HorseCard horse={horse} locale={locale} />
          </li>
        ))}
      </ul>
      {next !== null && (
        <ShowMore
          label={t('more')}
          shown={items.length}
          total={first.total}
          failed={failed}
          pending={pending}
          onClick={more}
        />
      )}
    </>
  );
}
