'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { setFollow, type FollowKind } from '@/app/[locale]/account/actions';

/** Unfollow, on My Galopia: the row goes once it is saved. */
export function Unfollow({ kind, id, name }: { kind: FollowKind; id: string; name: string }) {
  const t = useTranslations('follow');
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <span className="grid justify-items-end gap-1">
      <button
        type="button"
        aria-label={t('unfollowLabel', { name })}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setFailed((await setFollow(kind, id, false)) !== null);
          })
        }
        className="h-9 rounded-md border px-3 text-[13.5px] font-semibold hover:bg-accent disabled:opacity-60"
      >
        {t('unfollow')}
      </button>
      <span aria-live="polite" className="text-[12.5px] font-semibold text-live-text">
        {failed && <span role="alert">{t('failed')}</span>}
      </span>
    </span>
  );
}
