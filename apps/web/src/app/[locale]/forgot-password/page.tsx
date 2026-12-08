import { useTranslations } from 'next-intl';
import { AuthLayout } from '@/components/auth/auth-layout';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { Link } from '@/i18n/navigation';

export default function ForgotPasswordPage() {
  const t = useTranslations('auth');
  return (
    <AuthLayout>
      <h1 className="text-[32px] leading-tight font-bold">{t('forgotTitle')}</h1>
      <p className="text-muted-foreground">{t('forgotText')}</p>
      <ForgotPasswordForm />
      <Link href="/sign-in" className="text-[13.5px] font-semibold text-link hover:underline">
        {t('backToSignIn')}
      </Link>
    </AuthLayout>
  );
}
