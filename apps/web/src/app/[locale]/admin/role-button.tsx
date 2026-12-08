'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { quietButton } from '@/components/organiser/styles';
import { setOrganiser } from './actions';

export function OrganiserButton({ userId, isOrganiser }: { userId: string; isOrganiser: boolean }) {
  const t = useTranslations('admin');
  const [result, action, pending] = useActionState(() => setOrganiser(userId, !isOrganiser), null);
  return (
    <form action={action} className="grid justify-items-end gap-1">
      <button type="submit" disabled={pending} className={quietButton}>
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
