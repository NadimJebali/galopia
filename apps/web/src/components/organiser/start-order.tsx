'use client';

import { ArrowDown, ArrowUp, Shuffle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import type { Locale } from '@/i18n/routing';
import type { JumpingClass } from '@/lib/api/client';
import { saveStartOrder } from '@/app/[locale]/organiser/actions';
import { cn } from '@/lib/utils';
import { primaryButton, quietButton } from './styles';

type Pair = JumpingClass['standings'][number]['entry'];

/** A fair shuffle (Fisher–Yates) on the browser's random numbers. */
function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

/**
 * A show-jumping class's start order: drawn at random with one button, then adjusted by hand
 * before it is saved. The jump-off keeps the same order among those who ride it.
 */
export function StartOrder({
  eventId,
  jumping,
  editable,
}: {
  eventId: string;
  jumping: JumpingClass;
  editable: boolean;
}) {
  const t = useTranslations('organiser.jumping');
  const locale = useLocale() as Locale;
  const [pairs, setPairs] = useState<Pair[]>(() =>
    jumping.standings
      .toSorted(
        (a, b) =>
          (a.startOrder ?? Infinity) - (b.startOrder ?? Infinity) ||
          (a.entry.bib ?? Infinity) - (b.entry.bib ?? Infinity),
      )
      .map((s) => s.entry),
  );
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const drawn = jumping.standings.some((s) => s.startOrder !== null);

  const move = (index: number, by: -1 | 1) => {
    setStatus(null);
    setPairs((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by]!, next[index]!];
      return next;
    });
  };
  const save = () =>
    startTransition(async () => {
      const failed = await saveStartOrder(
        eventId,
        jumping.competitionId,
        pairs.map((p) => p.id),
      );
      setStatus(
        failed
          ? { ok: false, text: failed.message ?? t('failed') }
          : { ok: true, text: t('orderSaved') },
      );
    });

  if (pairs.length === 0) {
    return <p className="text-muted-foreground">{t('noEntries')}</p>;
  }
  const icon = 'grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40';
  return (
    <div className="grid gap-3">
      {!drawn && <p className="text-[14px] text-muted-foreground">{t('notDrawn')}</p>}
      <ol aria-label={t('startOrder')} className="grid rounded-[10px] border bg-card">
        {pairs.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 border-t px-4 py-2 first:border-t-0">
            <span className="w-6 font-heading text-[17px] font-bold tabular-nums">{i + 1}</span>
            <span className="grid flex-1">
              <b className="font-semibold">{p.horse.name[locale]}</b>
              <span className="text-[13.5px] text-muted-foreground">
                {p.bib !== null && <>{t('bib', { bib: p.bib })} · </>}
                {p.rider.name[locale]}
              </span>
            </span>
            {editable && (
              <span className="flex">
                <button
                  type="button"
                  aria-label={t('up', { horse: p.horse.name[locale] })}
                  title={t('up', { horse: p.horse.name[locale] })}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className={icon}
                >
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('down', { horse: p.horse.name[locale] })}
                  title={t('down', { horse: p.horse.name[locale] })}
                  disabled={i === pairs.length - 1}
                  onClick={() => move(i, 1)}
                  className={icon}
                >
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {editable && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setStatus(null);
              setPairs(shuffle);
            }}
            className={quietButton}
          >
            <Shuffle aria-hidden="true" className="size-4" />
            {t('draw')}
          </button>
          <button type="button" disabled={pending} onClick={save} className={primaryButton}>
            {t('saveOrder')}
          </button>
        </div>
      )}
      <p
        aria-live="polite"
        className={cn('text-[14px] font-semibold', status && !status.ok && 'text-live-text')}
      >
        {status?.text}
      </p>
    </div>
  );
}
