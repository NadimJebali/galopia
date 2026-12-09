'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { inviteOfficial } from '@/app/[locale]/organiser/actions';
import { SubmitButton } from '@/components/auth/fields';
import { formatPhone, toTunisianNumber } from '@/lib/phone';
import { control, fieldLabel } from './styles';

/** Invites a mobile number to one of the competition's gates. */
export function OfficialInvite({
  eventId,
  competitionId,
  gates,
}: {
  eventId: string;
  competitionId: string;
  gates: { id: string; name: string }[];
}) {
  const t = useTranslations('officials.organiser.invite');
  const id = useId();
  const [number, setNumber] = useState('');
  const [gateId, setGateId] = useState(gates[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLParagraphElement>(null);

  const fail = (message: string) => {
    setSent(null);
    setError(message);
    requestAnimationFrame(() => alertRef.current?.focus());
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const phoneNumber = toTunisianNumber(number);
    if (!phoneNumber) return fail(t('badNumber'));
    startTransition(async () => {
      const result = await inviteOfficial(eventId, competitionId, { phoneNumber, gateId });
      if (result) return fail(t(result));
      setError(null);
      setNumber('');
      setSent(t('sent', { number: formatPhone(phoneNumber) }));
    });
  }

  return (
    <form
      aria-labelledby={`${id}-title`}
      onSubmit={submit}
      noValidate
      className="grid gap-4 rounded-[10px] border bg-card p-5"
    >
      <div className="grid gap-1">
        <h2 id={`${id}-title`} className="text-[22px] font-bold">
          {t('title')}
        </h2>
        <p className="text-[14px] text-muted-foreground">{t('hint')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-number`} className={fieldLabel}>
            {t('number')}
          </label>
          <input
            id={`${id}-number`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            dir="ltr"
            placeholder="98 765 432"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            aria-invalid={error === t('badNumber') || undefined}
            className={control}
          />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-gate`} className={fieldLabel}>
            {t('gate')}
          </label>
          <select
            id={`${id}-gate`}
            value={gateId}
            onChange={(e) => setGateId(e.target.value)}
            className={control}
          >
            {gates.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text outline-none"
        >
          {error}
        </p>
      )}
      <p role="status" className="text-[14px] text-muted-foreground empty:hidden">
        {sent}
      </p>
      <div>
        <SubmitButton busy={pending}>{t('submit')}</SubmitButton>
      </div>
    </form>
  );
}
