'use client';

import { useLocale, useNow, useTranslations } from 'next-intl';
import { formatDate } from '@/lib/dates';

/** The time of day in Tunisia, ticking each second, as on a broadcast. */
export function TunisClock() {
  const t = useTranslations('home');
  const locale = useLocale();
  const now = useNow({ updateInterval: 1_000 });
  return (
    <p className="text-end">
      <small className="block text-[13px] text-muted-foreground">{t('timeOfDay')}</small>
      <strong
        suppressHydrationWarning
        className="font-heading text-[56px] leading-none font-bold tracking-[.01em] text-gold-text tabular-nums max-[900px]:text-[40px] dark:text-gold"
      >
        {formatDate(locale, now, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        })}
      </strong>
    </p>
  );
}
