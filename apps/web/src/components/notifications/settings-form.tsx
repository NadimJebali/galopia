'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { saveNotificationSettings } from '@/app/[locale]/notifications/actions';
import type { NotificationSettings } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const KINDS = ['gatePassed', 'out', 'finished', 'results'] as const;

/** Which news the visitor hears about: a switch each, saved as soon as it is turned. */
export function NotificationSettingsForm({ initial }: { initial: NotificationSettings }) {
  const t = useTranslations('notifications.settings');
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null);
  const [pending, startTransition] = useTransition();
  const turn = (kind: (typeof KINDS)[number]) => {
    const next = { ...settings, [kind]: !settings[kind] };
    setSettings(next);
    startTransition(async () => {
      const saved = await saveNotificationSettings(next);
      if (!saved) setSettings(settings);
      setStatus(saved ? 'saved' : 'failed');
    });
  };
  return (
    <fieldset className="grid gap-3 rounded-[10px] border bg-card p-5">
      <legend className="sr-only">{t('title')}</legend>
      {KINDS.map((kind) => (
        <label key={kind} className="flex items-center justify-between gap-4">
          <span className="text-[15px]">{t(kind)}</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings[kind]}
            // Not `disabled`: that would drop the keyboard focus while it saves.
            aria-disabled={pending}
            onClick={() => pending || turn(kind)}
            className={cn(
              'relative h-6 w-11 shrink-0 rounded-full border transition-colors aria-disabled:opacity-60',
              settings[kind] ? 'bg-primary' : 'bg-muted',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-0.5 size-[18px] rounded-full bg-background shadow transition-[inset-inline-start]',
                settings[kind] ? 'start-[22px]' : 'start-0.5',
              )}
            />
          </button>
        </label>
      ))}
      <p role="status" className="min-h-5 text-[13.5px] text-muted-foreground">
        {status === 'saved' && t('saved')}
        {status === 'failed' && <span className="font-semibold text-live-text">{t('failed')}</span>}
      </p>
    </fieldset>
  );
}
