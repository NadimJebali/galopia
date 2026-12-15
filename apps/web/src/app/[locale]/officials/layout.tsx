import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { locale as rootLocale } from 'next/root-params';
import { Suspense } from 'react';
import { OfflineApp } from '@/components/officials/offline-app';
import { ClientMessages } from '@/i18n/client-messages';

const manifestOf = (locale: string) => `/${locale}/officials/manifest.webmanifest`;

/** The officials' app installs to a phone's home screen. */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations({ locale, namespace: 'officials.app' });
  return {
    manifest: manifestOf(locale),
    appleWebApp: { capable: true, title: t('shortName'), statusBarStyle: 'black-translucent' },
    icons: { apple: '/officials/icon-180.png' },
  };
}

export default async function OfficialsLayout({ children }: LayoutProps<'/[locale]/officials'>) {
  const locale = await rootLocale();
  return (
    // The gate, the officials' list and their sign-in by texted code.
    <ClientMessages also={['officials', 'auth']}>
      {children}
      {/* It follows the path, which is known only per request. */}
      <Suspense>
        <OfflineApp manifest={manifestOf(locale)} />
      </Suspense>
    </ClientMessages>
  );
}
