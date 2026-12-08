import { useTranslations } from 'next-intl';

/** Placeholder until the home page ticket; the shell is what this route shows for now. */
export default function HomePage() {
  const t = useTranslations('meta');
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-7 py-10 max-[900px]:px-3.5">
      <h1 className="font-heading text-5xl font-extrabold">Galopia</h1>
      <p className="mt-2 text-muted-foreground">{t('tagline')}</p>
    </main>
  );
}
