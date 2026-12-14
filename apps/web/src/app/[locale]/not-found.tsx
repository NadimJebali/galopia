import { SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

/** An address with no page, or one whose event, horse or rider doesn't exist. */
export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <div className="mx-auto w-full max-w-[960px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <section className="mx-auto mt-16 grid max-w-md justify-items-center gap-3 text-center">
        <SearchX aria-hidden="true" className="size-8 text-muted-foreground" />
        <h1 className="text-[28px] leading-tight font-bold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('text')}</p>
        <Link href="/" className="font-semibold text-link hover:underline">
          {t('backHome')}
        </Link>
      </section>
    </div>
  );
}
