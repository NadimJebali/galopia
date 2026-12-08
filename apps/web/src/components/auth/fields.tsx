'use client';

import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useId,
  useState,
  useSyncExternalStore,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon: LucideIcon;
  hint?: ReactNode;
  /** Fixed text before the value, such as a country code. */
  prefix?: string;
};

export function Field({ label, icon: Icon, hint, prefix, className, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-soft">
        {label}
      </label>
      {/* A left-to-right value (email, phone) keeps its icon and prefix on the left in Arabic too. */}
      <span
        dir={input.dir}
        className="flex h-[42px] items-center gap-2 rounded-md border bg-background px-3 focus-within:ring-2 focus-within:ring-ring"
      >
        <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        {prefix && (
          <span dir="ltr" className="text-[15px] font-semibold text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          id={id}
          className={cn('h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none', className)}
          {...input}
        />
      </span>
      {hint && <small className="text-[12.5px] text-muted-foreground">{hint}</small>}
    </div>
  );
}

export function PasswordField({ label, icon: Icon, hint, ...input }: FieldProps) {
  const t = useTranslations('auth');
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-soft">
        {label}
      </label>
      <span className="flex h-[42px] items-center gap-2 rounded-md border bg-background ps-3 focus-within:ring-2 focus-within:ring-ring">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          dir="ltr"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none"
          {...input}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? t('hidePassword') : t('showPassword')}
          className="grid h-full w-10 place-items-center text-muted-foreground hover:text-foreground"
        >
          {shown ? (
            <EyeOff aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
        </button>
      </span>
      {hint && <small className="text-[12.5px] text-muted-foreground">{hint}</small>}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-live/40 bg-live/10 px-3 py-2.5 text-[14px] font-semibold text-live-text"
    >
      {message}
    </p>
  );
}

export function FormNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="rounded-md border border-recovery/40 bg-recovery/10 px-3 py-2.5 text-[14px] font-semibold text-recovery"
    >
      {message}
    </p>
  );
}

const noop = () => () => {};

/**
 * Disabled until the page's script has loaded: submitted earlier, the browser would send the
 * form itself instead of our handler.
 */
export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const t = useTranslations('auth');
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return (
    <button
      type="submit"
      disabled={busy || !ready}
      aria-busy={busy || undefined}
      className="h-[42px] rounded-md bg-primary px-[18px] text-[15px] font-bold text-primary-foreground hover:bg-[#B02E25] disabled:opacity-70"
    >
      {busy ? t('busy') : children}
    </button>
  );
}
