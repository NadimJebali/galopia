import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { ModeSwitch } from '@/components/auth/mode-switch';
import { SignInForm } from '@/components/auth/sign-in-form';

export default function SignInPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <ModeSwitch current="sign-in" />
      <h1 className="text-[32px] leading-tight font-bold">{t('welcomeBack')}</h1>
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthLayout>
  );
}
