import { useTranslations } from 'next-intl';
import { AuthLayout } from '@/components/auth/auth-layout';
import { ModeSwitch } from '@/components/auth/mode-switch';
import { SignUpForm } from '@/components/auth/sign-up-form';

export default function SignUpPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <ModeSwitch current="sign-up" />
      <h1 className="text-[32px] leading-tight font-bold">{t('join')}</h1>
      <SignUpForm />
    </AuthLayout>
  );
}
