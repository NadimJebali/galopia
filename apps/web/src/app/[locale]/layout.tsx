import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locale as rootLocale } from 'next/root-params';
import { Direction } from 'radix-ui';
import { SiteHeader } from '@/components/site-header';
import { ThemeProvider } from '@/components/theme-provider';
import { ClientMessages } from '@/i18n/client-messages';
import { routing } from '@/i18n/routing';
import { fontVariables } from '../fonts';
import '../globals.css';

export const metadata: Metadata = {
  title: 'Galopia',
  description: 'Tunisia’s equestrian events, live',
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children }: LayoutProps<'/[locale]'>) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const t = await getTranslations({ locale, namespace: 'header' });

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${fontVariables} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ClientMessages>
          {/* Menus and tabs lay themselves out from this, not from the page's dir attribute. */}
          <Direction.Provider dir={dir}>
            <ThemeProvider>
              {/* Keyboard and screen-reader users' way past the header, shown once focused. */}
              <a
                href="#content"
                className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2.5 focus:font-semibold focus:text-foreground focus:shadow-lg focus:ring-3 focus:ring-ring/50"
              >
                {t('skipToContent')}
              </a>
              <SiteHeader />
              {/* Each page's landmark; the skip link moves the focus here. */}
              <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
                {children}
              </main>
            </ThemeProvider>
          </Direction.Provider>
        </ClientMessages>
      </body>
    </html>
  );
}
