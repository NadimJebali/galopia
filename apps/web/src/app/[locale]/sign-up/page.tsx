import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { MethodTabs } from '@/components/auth/method-tabs';
import { ModeSwitch } from '@/components/auth/mode-switch';
import { PhoneCodeForm } from '@/components/auth/phone-code-form';
import { SignUpForm } from '@/components/auth/sign-up-form';

export default function SignUpPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <ModeSwitch current="sign-up" />
      <h1 className="text-[32px] leading-tight font-bold">{t('join')}</h1>
      <Suspense>
        <MethodTabs email={<SignUpForm />} phone={<PhoneCodeForm askName />} />
      </Suspense>
    </AuthLayout>
  );
}
