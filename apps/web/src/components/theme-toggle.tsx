'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';

const noop = () => () => {};

export function ThemeToggle() {
  const t = useTranslations('header');
  const { resolvedTheme, setTheme } = useTheme();
  // The stored theme is only known in the browser; render a stable button until then.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const dark = !mounted || resolvedTheme !== 'light';
  return (
    <Button
      variant="outline"
      size="icon-lg"
      aria-label={dark ? t('toLight') : t('toDark')}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
