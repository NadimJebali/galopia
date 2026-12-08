'use client';

import { ThemeProvider as NextThemes } from 'next-themes';
import type { ReactNode } from 'react';

/** Dark is the house default; the visitor's choice is stored in the browser. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemes
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      storageKey="galopia-theme"
      disableTransitionOnChange
    >
      {children}
    </NextThemes>
  );
}
