import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { locale as rootLocale } from 'next/root-params';
import type { ReactNode } from 'react';

/**
 * The namespaces the browser needs on every page: those of the client components in the header
 * and on the public pages. Server components read every message on the server and need none.
 */
const EVERY_PAGE = [
  'header',
  'notifications',
  'follow',
  'home',
  'event',
  'eventPage',
  'governorates',
  'horses',
  'riders',
  'lists',
];

/**
 * Hands the browser the messages its client components use: those every page needs, and `also`
 * the namespaces of an area's own (sign-in, organiser, officials, admin). Sending every message
 * cost every page 43 kB of JSON to download, parse and hydrate (docs/decisions.md, performance).
 * A client component using another namespace must have it added here or in its area's layout.
 */
export async function ClientMessages({
  also = [],
  children,
}: {
  also?: string[];
  children: ReactNode;
}) {
  const messages = await getMessages({ locale: await rootLocale() });
  const picked = Object.fromEntries([...EVERY_PAGE, ...also].map((ns) => [ns, messages[ns]]));
  return <NextIntlClientProvider messages={picked}>{children}</NextIntlClientProvider>;
}
