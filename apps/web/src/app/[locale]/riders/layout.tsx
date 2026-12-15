import type { ReactNode } from 'react';
import { ClientMessages } from '@/i18n/client-messages';

/** The riders' pages: the list's rows and their results are drawn in the browser. */
export default function RidersLayout({ children }: { children: ReactNode }) {
  return <ClientMessages also={['profile', 'jumping', 'racing']}>{children}</ClientMessages>;
}
