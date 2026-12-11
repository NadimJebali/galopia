import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

/** The officials' app as a phone installs it, in the official's language. */
export async function GET(
  _: Request,
  { params }: RouteContext<'/[locale]/officials/manifest.webmanifest'>,
) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new Response(null, { status: 404 });
  // Read directly: route handlers can't take the locale from the root segment yet.
  const { officials } = (await import(`../../../../../messages/${locale}.json`)).default;
  const t = (key: 'name' | 'shortName' | 'description'): string => officials.app[key];
  return Response.json(
    {
      name: t('name'),
      short_name: t('shortName'),
      description: t('description'),
      lang: locale,
      dir: locale === 'ar' ? 'rtl' : 'ltr',
      start_url: `/${locale}/officials`,
      scope: `/${locale}/officials`,
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#0D0E18',
      theme_color: '#0D0E18',
      icons: [180, 192, 512].map((size) => ({
        src: `/officials/icon-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
      })),
    },
    { headers: { 'content-type': 'application/manifest+json' } },
  );
}
