'use client';

import { Lock, Mail, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { sessionChanged } from '@/lib/api/browser-session';
import { authClient, authErrorKey, isEmail } from '@/lib/auth-client';
import { Field, FormError, PasswordField, SubmitButton } from './fields';

export function SignUpForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get('name')).trim();
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    if (!name) return setError(t('errors.name'));
    if (!isEmail(email)) return setError(t('errors.email'));
    if (password.length < 8) return setError(t('errors.passwordShort'));

    setBusy(true);
    setError(null);
    const { error: failed } = await authClient.signUp.email({ name, email, password });
    setBusy(false);
    if (failed) return setError(t(`errors.${authErrorKey(failed.code)}`));
    sessionChanged();
    router.push('/');
    router.refresh();
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-3.5">
      <FormError message={error} />
      <Field label={t('name')} icon={User} name="name" autoComplete="name" />
      <Field
        label={t('email')}
        icon={Mail}
        name="email"
        type="email"
        autoComplete="email"
        dir="ltr"
      />
      <PasswordField
        label={t('password')}
        icon={Lock}
        name="password"
        autoComplete="new-password"
        hint={t('passwordHint')}
      />
      <SubmitButton busy={busy}>{t('createAccount')}</SubmitButton>
    </form>
  );
}
