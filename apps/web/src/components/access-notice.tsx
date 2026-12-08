import { Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

/** Shown in place of a page the signed-in visitor's roles don't open. */
export async function AccessNotice({ area }: { area: 'organiser' | 'admin' }) {
  const t = await getTranslations('access');
  return (
    <section className="mx-auto mt-16 grid max-w-md justify-items-center gap-3 text-center">
      <Lock aria-hidden="true" className="size-8 text-muted-foreground" />
      <h1 className="text-[28px] leading-tight font-bold">
        {area === 'organiser' ? t('organiserOnly') : t('adminOnly')}
      </h1>
      {area === 'organiser' && <p className="text-muted-foreground">{t('organiserOnlyText')}</p>}
      <Link href="/" className="font-semibold text-link hover:underline">
        {t('backHome')}
      </Link>
    </section>
  );
}
