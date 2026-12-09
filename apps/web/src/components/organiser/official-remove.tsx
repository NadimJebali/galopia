'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { removeOfficial } from '@/app/[locale]/organiser/actions';
import { quietButton } from './styles';

export function OfficialRemove({
  eventId,
  competitionId,
  assignmentId,
  official,
}: {
  eventId: string;
  competitionId: string;
  assignmentId: string;
  official: string;
}) {
  const t = useTranslations('officials.organiser');
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <span className="grid justify-items-end gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={t('removeLabel', { official })}
        onClick={() =>
          startTransition(async () =>
            setFailed((await removeOfficial(eventId, competitionId, assignmentId)) === 'failed'),
          )
        }
        className={`${quietButton} h-9 px-3`}
      >
        <X aria-hidden="true" className="size-4" />
        {t('remove')}
      </button>
      {failed && (
        <span role="alert" className="text-[13px] font-semibold text-live-text">
          {t('removeFailed')}
        </span>
      )}
    </span>
  );
}
