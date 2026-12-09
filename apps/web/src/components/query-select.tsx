'use client';

import type { ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';

/**
 * A filter chosen from a list: choosing moves to the address with it, keeping the other
 * filters (`query`), like the filters' links.
 */
export function QuerySelect({
  pathname,
  query,
  name,
  value,
  label,
  allLabel,
  options,
  icon,
}: {
  pathname: string;
  query: Record<string, string>;
  name: string;
  value: string | undefined;
  label: string;
  allLabel: string;
  options: { value: string; label: string }[];
  icon?: ReactNode;
}) {
  const router = useRouter();
  return (
    <label className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <span className="text-[13px] font-semibold text-ink-soft">{label}</span>
      <span className="flex h-[42px] items-center gap-2 rounded-md border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
        {icon}
        <select
          value={value ?? ''}
          onChange={(e) =>
            router.push({
              pathname,
              query: e.target.value ? { ...query, [name]: e.target.value } : query,
            })
          }
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        >
          <option value="">{allLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
