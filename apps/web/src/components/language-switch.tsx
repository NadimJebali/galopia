'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { cn } from '@/lib/utils';

const LABELS = {
  en: { short: 'EN', name: 'English' },
  fr: { short: 'FR', name: 'Français' },
  ar: { short: 'ع', name: 'العربية' },
} as const;

/**
 * EN · FR · ع, each linking to this page in that language. The current address is runtime data
 * on dynamic routes, so the header renders <LanguageLinks /> as the fallback until it is known.
 */
export function LanguageSwitch() {
  return <LanguageLinks pathname={usePathname()} />;
}

export function LanguageLinks({ pathname = '/' }: { pathname?: string }) {
  const t = useTranslations('header');
  const current = useLocale();
  return (
    <div
      role="group"
      aria-label={t('language')}
      className="flex h-9 overflow-hidden rounded-md border"
    >
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          lang={locale}
          aria-current={locale === current ? 'true' : undefined}
          className={cn(
            'grid min-w-10 place-items-center px-3 text-sm font-bold text-muted-foreground hover:text-foreground',
            locale === current && 'bg-foreground text-background hover:text-background',
          )}
        >
          <span aria-hidden="true">{LABELS[locale].short}</span>
          <span className="sr-only">{LABELS[locale].name}</span>
        </Link>
      ))}
    </div>
  );
}
