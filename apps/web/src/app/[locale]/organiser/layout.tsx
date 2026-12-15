import type { ReactNode } from 'react';
import { ClientMessages } from '@/i18n/client-messages';

/** The organiser's area: its forms' messages go to the browser here only. */
export default function OrganiserLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages also={['organiser', 'entries', 'course', 'jumping', 'racing', 'officials']}>
      {children}
    </ClientMessages>
  );
}
