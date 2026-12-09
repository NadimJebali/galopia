import { Search, X } from 'lucide-react';
import Form from 'next/form';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/** A list's filters, read from the address: `query` holds the ones that are set. */
export type Query = Record<string, string>;

/** Leaves out the filters that are not set. */
export const definedQuery = (filters: Record<string, string | undefined>): Query =>
  Object.fromEntries(
    Object.entries(filters).filter((e): e is [string, string] => e[1] !== undefined && e[1] !== ''),
  );

export const without = (query: Query, name: string): Query =>
  Object.fromEntries(Object.entries(query).filter(([key]) => key !== name));

/** The rail that holds a list's filters. */
export function FilterRail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside
      aria-label={label}
      className="grid grid-cols-[minmax(0,1fr)] gap-[18px] rounded-[10px] border bg-card px-[18px] py-4 lg:sticky lg:top-20"
    >
      <h2 className="text-xl font-bold">{label}</h2>
      {children}
    </aside>
  );
}

/** Searching by name: a plain form, so it works before the page's script has loaded. */
export function SearchForm({
  action,
  query,
  label,
  placeholder,
  submit,
}: {
  action: string;
  query: Query;
  label: string;
  placeholder: string;
  submit: string;
}) {
  return (
    <Form action={action} role="search" className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <label htmlFor="filter-q" className="text-[13px] font-semibold text-ink-soft">
        {label}
      </label>
      <span className="flex h-[42px] items-center gap-2 rounded-md border bg-background ps-3 focus-within:ring-2 focus-within:ring-ring">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input
          id="filter-q"
          name="q"
          type="search"
          defaultValue={query.q ?? ''}
          placeholder={placeholder}
          maxLength={100}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        <button
          type="submit"
          className="h-full rounded-e-md border-s px-3 text-[13.5px] font-semibold hover:bg-accent"
        >
          {submit}
        </button>
      </span>
      {Object.entries(without(query, 'q')).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </Form>
  );
}

/** One choice of a filter shown as buttons; the chosen one is marked. */
export function FilterOption({
  pathname,
  query,
  selected,
  children,
}: {
  pathname: string;
  query: Query;
  selected: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={{ pathname, query }}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13.5px] font-semibold text-ink-soft hover:bg-accent',
        selected && 'border-foreground bg-foreground text-background hover:bg-foreground',
      )}
    >
      {children}
    </Link>
  );
}

export function ClearFilters({ pathname, label }: { pathname: string; label: string }) {
  return (
    <Link
      href={pathname}
      className="inline-flex w-fit items-center gap-1.5 text-[13.5px] font-semibold text-link hover:underline"
    >
      <X aria-hidden="true" className="size-4" />
      {label}
    </Link>
  );
}

/** What a list says when nothing matches its filters, with the way to widen it. */
export function NoMatch({
  title,
  hint,
  pathname,
  clear,
}: {
  title: string;
  hint: string;
  pathname: string;
  clear: string;
}) {
  return (
    <div className="grid justify-items-start gap-2 rounded-[10px] border bg-card p-6">
      <p className="font-bold">{title}</p>
      <p className="text-muted-foreground">{hint}</p>
      <ClearFilters pathname={pathname} label={clear} />
    </div>
  );
}
