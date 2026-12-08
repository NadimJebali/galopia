'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient, authErrorKey } from '@/lib/auth-client';
import { FormError, PasswordField, SubmitButton } from './fields';

export function ResetPasswordForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const params = useSearchParams();
  // The API sends the visitor here with ?token=…, or ?error=INVALID_TOKEN when the link is stale.
  const token = params.get('token');
  const linkError = params.get('error')
    ? t('errors.resetExpired')
    : !token
      ? t('errors.noToken')
      : null;
  const [error, setError] = useState<string | null>(linkError);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token) return setError(t('errors.noToken'));
    const newPassword = String(new FormData(e.currentTarget).get('password'));
    if (newPassword.length < 8) return setError(t('errors.passwordShort'));

    setBusy(true);
    setError(null);
    const { error: failed } = await authClient.resetPassword({ token, newPassword });
    setBusy(false);
    if (failed) return setError(t(`errors.${authErrorKey(failed.code)}`));
    router.push('/sign-in?reset=done');
  }

  if (linkError) {
    return (
      <div className="grid gap-3.5">
        <FormError message={error} />
        <Link href="/forgot-password" className="font-semibold text-link hover:underline">
          {t('forgotTitle')}
        </Link>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-3.5">
      <FormError message={error} />
      <PasswordField
        label={t('newPassword')}
        icon={Lock}
        name="password"
        autoComplete="new-password"
        hint={t('passwordHint')}
      />
      <SubmitButton busy={busy}>{t('resetSubmit')}</SubmitButton>
    </form>
  );
}
