'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ListQuery } from '@/app/[locale]/list-actions';
import { DisciplineTag } from '@/components/event-labels';
import { Initials } from '@/components/profile';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { RiderPage } from '@/lib/api/client';
import { ShowMore, usePages } from './show-more';

const th = 'px-4 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
const td = 'border-t px-4 py-3';

/** The riders list, 30 at a time: name and club, disciplines, region and competitions. */
export function RiderList({ first, query }: { first: RiderPage; query: ListQuery }) {
  const t = useTranslations('riders');
  const g = useTranslations('governorates');
  const locale = useLocale() as Locale;
  const { items, next, failed, pending, more, container } = usePages(
    'riders',
    first,
    query,
    locale,
  );
  return (
    <>
      <div className="relative min-w-0 overflow-x-auto rounded-[10px] border bg-card">
        <table className="w-full min-w-[560px] border-collapse text-[15px]">
          <thead>
            <tr>
              <th className={th}>{t('rider')}</th>
              <th className={th}>{t('disciplines')}</th>
              <th className={th}>{t('governorate')}</th>
              <th className={`${th} text-end`}>{t('competitions')}</th>
            </tr>
          </thead>
          <tbody ref={container as React.RefObject<HTMLTableSectionElement>}>
            {items.map((rider) => (
              <tr key={rider.id} data-item>
                <td className={td}>
                  <Link
                    href={`/riders/${rider.id}`}
                    className="flex items-center gap-3 hover:underline"
                  >
                    <Initials name={rider.name[locale]} />
                    <span className="grid">
                      <span className="font-semibold">{rider.name[locale]}</span>
                      {rider.club && (
                        <span className="text-[13.5px] text-muted-foreground">
                          {rider.club.name[locale]}
                        </span>
                      )}
                    </span>
                  </Link>
                </td>
                <td className={td}>
                  <span className="flex flex-wrap gap-x-3 gap-y-1">
                    {rider.disciplines.length
                      ? rider.disciplines.map((d) => <DisciplineTag key={d} discipline={d} />)
                      : '—'}
                  </span>
                </td>
                <td className={td}>{rider.governorate ? g(rider.governorate) : '—'}</td>
                <td className={`${td} text-end tabular-nums`}>{rider.entries}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
