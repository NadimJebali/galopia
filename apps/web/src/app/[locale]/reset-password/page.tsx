import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export default function ResetPasswordPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <h1 className="text-[32px] leading-tight font-bold">{t('resetTitle')}</h1>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
