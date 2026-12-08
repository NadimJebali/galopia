import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic, Saira, Saira_Condensed } from 'next/font/google';

// Self-hosted at build time. Latin faces come first in each stack; the Arabic faces
// (arabic subset only) take over for Arabic text, which the Latin faces do not cover.
export const saira = Saira({ subsets: ['latin', 'latin-ext'], variable: '--font-saira' });
export const sairaCondensed = Saira_Condensed({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-saira-condensed',
});
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
});
export const kufi = Noto_Kufi_Arabic({ subsets: ['arabic'], variable: '--font-kufi' });

export const fontVariables = [saira, sairaCondensed, plexArabic, kufi]
  .map((f) => f.variable)
  .join(' ');
