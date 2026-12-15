import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ClientMessages } from '@/i18n/client-messages';

/** The sign-in screens' frame (prototype): an indigo plate beside the form card. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('auth');
  return (
    <div className="mx-auto grid w-full max-w-[1100px] flex-1 items-start gap-[18px] px-7 py-10 max-[900px]:px-3.5 md:grid-cols-[minmax(0,1fr)_440px]">
      <div className="relative hidden min-h-[460px] overflow-hidden rounded-[10px] bg-indigo-deep p-8 text-[#F0E6D3] md:block">
        <h2 className="text-[40px] leading-tight font-bold">{t('plateTitle')}</h2>
        <p className="mt-3 max-w-[46ch] text-[15px] text-[#CFC5B3]">{t('plateText')}</p>
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-6 bg-[url(/guard.svg)] bg-size-[48px_24px] bg-repeat-x"
        />
      </div>
      <div className="grid gap-4 rounded-[10px] border bg-card p-7 max-sm:p-5">
        <ClientMessages also={['auth']}>{children}</ClientMessages>
      </div>
    </div>
  );
}
