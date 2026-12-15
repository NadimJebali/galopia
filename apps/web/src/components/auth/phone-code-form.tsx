'use client';

import { Smartphone, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { useRouter } from '@/i18n/navigation';
import { sessionChanged } from '@/lib/api/browser-session';
import { authClient, authErrorKey } from '@/lib/auth-client';
import { nextPath } from '@/lib/next-path';
import { formatPhone, toTunisianNumber } from '@/lib/phone';
import { Field, FormError, FormNotice, SubmitButton } from './fields';

const CODE_LENGTH = 6;

/**
 * Sign in (or join) with a Tunisian mobile number: the API texts a six-digit code, and the
 * first code for a number creates its account. `askName` names that account (create-account page).
 */
export function PhoneCodeForm({ askName = false }: { askName?: boolean }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const next = nextPath(useSearchParams().get('next'));
  const [number, setNumber] = useState<string | null>(null); // set once a code is sent
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(phoneNumber: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: failed } = await authClient.phoneNumber.sendOtp({ phoneNumber });
    setBusy(false);
    if (failed) {
      setError(t(`errors.${authErrorKey(failed.code)}`));
      return false;
    }
    return true;
  }

  async function submitNumber(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const typedName = String(form.get('name') ?? '').trim();
    const phoneNumber = toTunisianNumber(String(form.get('phone')));
    if (askName && !typedName) return setError(t('errors.name'));
    if (!phoneNumber) return setError(t('errors.phone'));
    setName(typedName);
    if (await sendCode(phoneNumber)) setNumber(phoneNumber);
  }

  async function verify(value: string) {
    if (!number) return;
    if (value.length < CODE_LENGTH) return setError(t('errors.codeShort'));
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: failed } = await authClient.phoneNumber.verify({
      phoneNumber: number,
      code: value,
    });
    if (failed) {
      setBusy(false);
      setCode('');
      return setError(t(`errors.${authErrorKey(failed.code)}`));
    }
    if (askName && name) await authClient.updateUser({ name });
    sessionChanged();
    router.push(next);
    router.refresh();
  }

  async function resend() {
    if (!number) return;
    setCode('');
    if (await sendCode(number)) setNotice(t('newCodeSent'));
  }

  if (!number) {
    return (
      <form method="post" onSubmit={submitNumber} noValidate className="grid gap-3.5">
        <FormError message={error} />
        {askName && <Field label={t('name')} icon={User} name="name" autoComplete="name" />}
        <Field
          label={t('phone')}
          icon={Smartphone}
          prefix="+216"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          dir="ltr"
          hint={t('phoneHint')}
        />
        <SubmitButton busy={busy}>{t('sendCode')}</SubmitButton>
      </form>
    );
  }

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
      noValidate
      className="grid gap-3.5"
    >
      <p className="text-muted-foreground">
        {t.rich('codeSent', { number: () => <bdi dir="ltr">{formatPhone(number)}</bdi> })}
      </p>
      <FormNotice message={notice} />
      <FormError message={error} />
      <div className="grid gap-1.5">
        <span className="text-[13px] font-semibold text-ink-soft">{t('code')}</span>
        <InputOTP
          aria-label={t('code')}
          maxLength={CODE_LENGTH}
          pattern="^[0-9]*$"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={setCode}
          onComplete={verify}
          disabled={busy}
          containerClassName="justify-start"
        >
          {/* Digits read left to right in every language. */}
          <InputOTPGroup dir="ltr" className="gap-2">
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <InputOTPSlot
                key={i}
                index={i}
                className="size-12 rounded-md border font-heading text-[22px] font-bold first:rounded-md last:rounded-md"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <SubmitButton busy={busy}>{t('verify')}</SubmitButton>
      <div className="flex flex-wrap justify-between gap-2 text-[13.5px] font-semibold">
        <button
          type="button"
          onClick={resend}
          disabled={busy}
          className="text-link hover:underline"
        >
          {t('newCode')}
        </button>
        <button
          type="button"
          onClick={() => {
            setNumber(null);
            setCode('');
            setError(null);
            setNotice(null);
          }}
          className="text-muted-foreground hover:underline"
        >
          {t('changeNumber')}
        </button>
      </div>
    </form>
  );
}
