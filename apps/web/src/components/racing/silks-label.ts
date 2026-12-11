import type { useTranslations } from 'next-intl';
import type { Runner } from '@/lib/api/client';
import { silkColourName } from '@/lib/racing';

type T = ReturnType<typeof useTranslations<'racing'>>;

/** How silks read aloud: "Silks: red, cream hoop". */
export function silksLabel(t: T, silks: Runner['silks']) {
  if (!silks) return t('noSilks');
  const name = (hex: string | null) => {
    const known = silkColourName(hex);
    return known ? t(`colours.${known}`) : t('otherColour');
  };
  return silks.pattern === 'PLAIN' || !silks.secondColour
    ? t('silksPlain', { colour: name(silks.colour) })
    : t('silks', {
        colour: name(silks.colour),
        second: name(silks.secondColour),
        pattern: t(`patterns.${silks.pattern}`),
      });
}
