'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { primaryButton } from '@/components/organiser/styles';
import { acceptAssignment } from './actions';

export function AcceptButton({ id }: { id: string }) {
  const t = useTranslations('officials.mine');
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <span className="grid justify-items-start gap-1">
      <button
        type="button"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() =>
          startTransition(async () => setFailed((await acceptAssignment(id)) === 'failed'))
        }
        className={primaryButton}
      >
        {t('accept')}
      </button>
      {failed && (
        <span role="alert" className="text-[13px] font-semibold text-live-text">
          {t('acceptFailed')}
        </span>
      )}
    </span>
  );
}
