import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { MethodTabs } from '@/components/auth/method-tabs';
import { ModeSwitch } from '@/components/auth/mode-switch';
import { PhoneCodeForm } from '@/components/auth/phone-code-form';
import { SignInForm } from '@/components/auth/sign-in-form';

export default function SignInPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <ModeSwitch current="sign-in" />
      <h1 className="text-[32px] leading-tight font-bold">{t('welcomeBack')}</h1>
      <MethodTabs
        email={
          <Suspense>
            <SignInForm />
          </Suspense>
        }
        phone={<PhoneCodeForm />}
      />
    </AuthLayout>
  );
}
