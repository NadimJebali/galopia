import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic, Saira, Saira_Condensed } from 'next/font/google';

// Self-hosted at build time. Latin faces come first in each stack; the Arabic faces take over
// for Arabic text, which the Latin faces do not cover. `subsets` and `preload` only decide what
// is preloaded: every page preloads the Latin faces, and the Latin-extended and Arabic faces load
// when text needs them, so English and French pages don't download Arabic fonts.
export const saira = Saira({ subsets: ['latin'], variable: '--font-saira' });
export const sairaCondensed = Saira_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-saira-condensed',
});
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  preload: false,
  variable: '--font-plex-arabic',
});
export const kufi = Noto_Kufi_Arabic({
  subsets: ['arabic'],
  preload: false,
  variable: '--font-kufi',
});

export const fontVariables = [saira, sairaCondensed, plexArabic, kufi]
  .map((f) => f.variable)
  .join(' ');
