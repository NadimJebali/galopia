'use client';

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { setFollow, type FollowKind } from '@/app/[locale]/account/actions';
import { cn } from '@/lib/utils';

export const followStyle =
  'inline-flex h-10 items-center gap-2 rounded-md border px-4 text-[14px] font-bold hover:bg-accent';

/**
 * The Follow toggle (docs/DESIGN.md: pressed toggles fill with ink). It changes once the
 * follow is saved, so what it shows is always what is saved.
 */
export function FollowButton({
  kind,
  id,
  following: saved,
}: {
  kind: FollowKind;
  id: string;
  following: boolean;
}) {
  const t = useTranslations('follow');
  const [following, setFollowing] = useState(saved);
  const [problem, setProblem] = useState<'limit' | 'failed' | null>(null);
  const [pending, startTransition] = useTransition();
  const toggle = () =>
    startTransition(async () => {
      const failed = await setFollow(kind, id, !following);
      setProblem(failed);
      if (!failed) setFollowing(!following);
    });
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        aria-pressed={following}
        aria-busy={pending}
        // Not `disabled`: that would drop the keyboard focus while it saves.
        aria-disabled={pending}
        onClick={() => pending || toggle()}
        className={cn(
          followStyle,
          'aria-disabled:opacity-70',
          following && 'border-foreground bg-foreground text-background hover:bg-foreground',
        )}
      >
        <Heart aria-hidden="true" className={cn('size-4', following && 'fill-current')} />
        {t(following ? 'following' : 'follow')}
      </button>
      <span aria-live="polite" className="text-[13.5px] font-semibold text-live-text">
        {problem && <span role="alert">{t(problem)}</span>}
      </span>
    </span>
  );
}
