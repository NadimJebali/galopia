'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { changeEntry } from '@/app/[locale]/organiser/actions';
import type { Entry, EntryChange } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useProblemText } from './entry-problems';
import { control } from './styles';

type Name = { en: string; fr: string; ar: string };

/** The competition's entries, each with its bib to edit and a button to withdraw or reinstate it. */
export function EntryTable({
  eventId,
  competitionId,
  entries,
  locale,
}: {
  eventId: string;
  competitionId: string;
  entries: Entry[];
  locale: keyof Name;
}) {
  const t = useTranslations('entries');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLParagraphElement>(null);

  const problemText = useProblemText();
  function change(entryId: string, body: EntryChange) {
    setError(null);
    if (body.bib != null && !(Number.isInteger(body.bib) && body.bib >= 1 && body.bib <= 9999)) {
      setError(problemText({ code: 'badBib' }));
      return;
    }
    startTransition(async () => {
      const result = await changeEntry(eventId, competitionId, entryId, body);
      if (result) {
        setError(
          result === 'bibTaken' ? t('bibTaken', { bib: body.bib ?? '' }) : t('changeFailed'),
        );
        requestAnimationFrame(() => alertRef.current?.focus());
      }
    });
  }

  if (entries.length === 0) return <p className="text-muted-foreground">{t('empty')}</p>;
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-2';
  return (
    <div className="grid gap-3">
      {error && (
        <p
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text outline-none"
        >
          {error}
        </p>
      )}
      <div className="relative overflow-x-auto rounded-lg border bg-card">
        <table aria-label={t('title')} className="w-full min-w-[680px] border-collapse text-[15px]">
          <thead>
            <tr>
              <th className={th}>{t('bib')}</th>
              <th className={th}>{t('rider')}</th>
              <th className={th}>{t('horse')}</th>
              <th className={th}>{t('club')}</th>
              <th className={th}>{t('status')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const rider = entry.rider.name[locale];
              const withdrawn = entry.status === 'WITHDRAWN';
              return (
                <tr key={entry.id} className={cn(withdrawn && 'text-muted-foreground')}>
                  <td className={td}>
                    <BibForm
                      id={`bib-${entry.id}`}
                      bib={entry.bib}
                      rider={rider}
                      busy={pending}
                      onSave={(bib) => change(entry.id, { bib })}
                    />
                  </td>
                  <td className={cn(td, 'font-semibold')}>
                    <bdi>{rider}</bdi>
                  </td>
                  <td className={td}>
                    <bdi>{entry.horse.name[locale]}</bdi>
                  </td>
                  <td className={td}>{entry.club ? <bdi>{entry.club[locale]}</bdi> : '—'}</td>
                  <td className={td}>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {withdrawn ? t('withdrawn') : t('entered')}
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          change(entry.id, { status: withdrawn ? 'ENTERED' : 'WITHDRAWN' })
                        }
                        className="text-[14px] font-semibold text-link hover:underline disabled:opacity-60"
                      >
                        {withdrawn ? t('reinstate') : t('withdraw')}
                        <span className="sr-only"> {rider}</span>
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BibForm({
  id,
  bib,
  rider,
  busy,
  onSave,
}: {
  id: string;
  bib: number | null;
  rider: string;
  busy: boolean;
  onSave: (bib: number | null) => void;
}) {
  const t = useTranslations('entries');
  const [value, setValue] = useState(bib === null ? '' : String(bib));
  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    onSave(trimmed === '' ? null : Number(trimmed));
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <label htmlFor={id} className="sr-only">
        {t('bibFor', { rider })}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        dir="ltr"
        min="1"
        max="9999"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={cn(control, 'h-9 w-[84px] tabular-nums')}
      />
      <button
        type="submit"
        disabled={busy}
        className="text-[14px] font-semibold text-link hover:underline disabled:opacity-60"
      >
        {t('save')}
        <span className="sr-only"> {t('bibOf', { rider })}</span>
      </button>
    </form>
  );
}
