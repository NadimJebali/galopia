'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { quietButton } from '@/components/organiser/styles';
import { cn } from '@/lib/utils';
import { setOrganiser } from './actions';

export function OrganiserButton({ userId, isOrganiser }: { userId: string; isOrganiser: boolean }) {
  const t = useTranslations('admin');
  const [result, action, pending] = useActionState(() => setOrganiser(userId, !isOrganiser), null);
  return (
    <form action={action} className="grid justify-items-end gap-1">
      {/* Not `disabled`: that would drop the keyboard focus while it saves. */}
      <button
        type="submit"
        aria-disabled={pending}
        onClick={(e) => pending && e.preventDefault()}
        className={cn(quietButton, 'aria-disabled:opacity-60')}
      >
        {isOrganiser ? t('removeOrganiser') : t('makeOrganiser')}
      </button>
      {result === 'failed' && (
        <p role="alert" className="text-[13px] font-semibold text-live-text">
          {t('failed')}
        </p>
      )}
    </form>
  );
}
