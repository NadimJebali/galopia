import type { ReactNode } from 'react';
import { ClientMessages } from '@/i18n/client-messages';

/** The horses' pages: the list's cards (sex, breed, age) are drawn in the browser. */
export default function HorsesLayout({ children }: { children: ReactNode }) {
  return <ClientMessages also={['horseFacts', 'profile']}>{children}</ClientMessages>;
}
