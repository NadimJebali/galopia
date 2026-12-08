'use client';

import { MapPin } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { filtersQuery, type Filters } from './filters';

/** Choosing a governorate moves to the address with that filter, like the other filters' links. */
export function GovernorateSelect({
  filters,
  options,
  label,
  allLabel,
}: {
  filters: Filters;
  options: { code: string; name: string }[];
  label: string;
  allLabel: string;
}) {
  const router = useRouter();
  return (
    <label className="grid gap-2">
      <span className="text-[13px] font-semibold text-ink-soft">{label}</span>
      <span className="flex h-[42px] items-center gap-2 rounded-md border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
        <MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <select
          value={filters.governorate ?? ''}
          onChange={(e) =>
            router.push({
              pathname: '/calendar',
              query: filtersQuery({ ...filters, governorate: e.target.value || undefined }),
            })
          }
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        >
          <option value="">{allLabel}</option>
          {options.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
