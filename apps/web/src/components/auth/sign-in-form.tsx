'use client';

import { Lock, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { sessionChanged } from '@/lib/api/browser-session';
import { authClient, authErrorKey, isEmail } from '@/lib/auth-client';
import { nextPath } from '@/lib/next-path';
import { Field, FormError, FormNotice, PasswordField, SubmitButton } from './fields';

export function SignInForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const params = useSearchParams();
  const justReset = params.get('reset') === 'done';
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    if (!isEmail(email)) return setError(t('errors.email'));
    if (!password) return setError(t('errors.passwordMissing'));

    setBusy(true);
    setError(null);
    const { error: failed } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (failed) return setError(t(`errors.${authErrorKey(failed.code)}`));
    sessionChanged();
    router.push(nextPath(params.get('next')));
    router.refresh();
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-3.5">
      <FormNotice message={justReset && !error ? t('resetDone') : null} />
      <FormError message={error} />
      <Field
        label={t('email')}
        icon={Mail}
        name="email"
        type="email"
        autoComplete="email"
        dir="ltr"
      />
      <div className="grid gap-1">
        <PasswordField
          label={t('password')}
          icon={Lock}
          name="password"
          autoComplete="current-password"
        />
        <Link
          href="/forgot-password"
          className="justify-self-end text-[13.5px] font-semibold text-link hover:underline"
        >
          {t('forgot')}
        </Link>
      </div>
      <SubmitButton busy={busy}>{t('signIn')}</SubmitButton>
    </form>
  );
}
