import type { ReactNode } from 'react';
import { ClientMessages } from '@/i18n/client-messages';

/** The admin's area: its buttons' messages go to the browser here only. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ClientMessages also={['admin']}>{children}</ClientMessages>;
}
