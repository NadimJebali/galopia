'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { primaryButton, quietButton } from '@/components/organiser/styles';
import { reopenCompetition } from './actions';
import { useFocusHandOff } from '@/lib/use-focus-hand-off';

export type ClosedItem = { id: string; name: string; closed: string };

/**
 * Closed competitions an admin can reopen. Reopening asks first: the results are withdrawn
 * until the competition is closed again.
 */
export function ClosedCompetitions({ items }: { items: ClosedItem[] }) {
  const t = useTranslations('admin.closed');
  const [confirming, setConfirming] = useState<string | null>(null);
  const handOff = useFocusHandOff(confirming);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const reopen = (item: ClosedItem) =>
    startTransition(async () => {
      const failed = await reopenCompetition(item.id);
      setConfirming(null);
      setMessage(
        failed
          ? { text: t(failed === 'conflict' ? 'notClosed' : 'failed'), failed: true }
          : { text: t('reopened', { name: item.name }), failed: false },
      );
    });

  return (
    <>
      <p role="status" className="min-h-0 text-[14px] font-semibold empty:hidden">
        {message && !message.failed ? message.text : ''}
      </p>
      {message?.failed && (
        <p role="alert" className="text-[14px] font-semibold text-live-text">
          {message.text}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="rounded-[10px] border bg-card">
          {items.map((item) => (
            <li key={item.id} className="grid gap-2 border-t px-4 py-3 first:border-t-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="grid">
                  <b className="font-semibold">
                    <bdi>{item.name}</bdi>
                  </b>
                  <span className="text-[13.5px] text-muted-foreground">{item.closed}</span>
                </span>
                {confirming !== item.id && (
                  <button
                    id={handOff.buttonId(item.id)}
                    type="button"
                    disabled={pending}
                    aria-label={t('reopenLabel', { name: item.name })}
                    onClick={() => setConfirming(item.id)}
                    className={quietButton}
                  >
                    {t('reopen')}
                  </button>
                )}
              </div>
              {confirming === item.id && (
                <div className="grid justify-items-start gap-2 rounded-md bg-muted p-3">
                  <p
                    id={handOff.panelId}
                    tabIndex={-1}
                    className="text-[14px] rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t('warning')}
                  </p>
                  <span className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => reopen(item)}
                      className={primaryButton}
                    >
                      {t('confirm')}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirming(null)}
                      className={quietButton}
                    >
                      {t('cancel')}
                    </button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
