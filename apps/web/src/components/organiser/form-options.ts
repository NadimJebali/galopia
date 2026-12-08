import 'server-only';
import { getTranslations } from 'next-intl/server';
import { GOVERNORATES } from '@/lib/governorates';

const DISCIPLINES = ['ENDURANCE', 'SHOW_JUMPING', 'RACING'] as const;

/** The event form's choices, named in the page's language and sorted by name. */
export async function formOptions(locale: string) {
  const [g, d] = await Promise.all([
    getTranslations('governorates'),
    getTranslations('event.discipline'),
  ]);
  const collator = new Intl.Collator(locale);
  return {
    governorates: GOVERNORATES.map((code) => ({ code, name: g(code) })).sort((a, b) =>
      collator.compare(a.name, b.name),
    ),
    disciplines: DISCIPLINES.map((code) => ({ code, name: d(code) })),
  };
}
