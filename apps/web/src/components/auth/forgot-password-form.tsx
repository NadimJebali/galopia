'use client';

import { Mail } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { authClient, isEmail } from '@/lib/auth-client';
import { Field, FormError, FormNotice, SubmitButton } from './fields';

export function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email')).trim();
    if (!isEmail(email)) return setError(t('errors.email'));

    setBusy(true);
    setError(null);
    // The email's link returns here, in this language, to choose the new password.
    const { error: failed } = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/${locale}/reset-password`,
    });
    setBusy(false);
    if (failed) return setError(t('errors.generic'));
    setSent(true); // the same answer whether or not the email has an account
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-3.5">
      <FormNotice message={sent ? t('forgotSent') : null} />
      <FormError message={error} />
      <Field
        label={t('email')}
        icon={Mail}
        name="email"
        type="email"
        autoComplete="email"
        dir="ltr"
      />
      <SubmitButton busy={busy}>{t('sendLink')}</SubmitButton>
    </form>
  );
}
