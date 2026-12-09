'use client';

import { Check, Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { checkEntryList, importEntryList } from '@/app/[locale]/organiser/actions';
import { SubmitButton } from '@/components/auth/fields';
import type { ImportReport } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useProblemText } from './entry-problems';
import { fieldLabel, primaryButton } from './styles';

const MAX_CHARACTERS = 500_000; // as the API allows

/**
 * Importing an entry list: the file is checked first and every row's problems are listed;
 * only a file with none can be imported, all at once.
 */
export function EntryImport({
  eventId,
  competitionId,
}: {
  eventId: string;
  competitionId: string;
}) {
  const t = useTranslations('entries.import');
  const te = useTranslations('entries');
  const problemText = useProblemText();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const reportRef = useRef<HTMLElement>(null);
  const [checked, setChecked] = useState<{
    name: string;
    csv: string;
    report: ImportReport;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function check(e: FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setError(null);
    setChecked(null);
    startTransition(async () => {
      let csv: string;
      try {
        csv = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      } catch {
        return setError(problemText({ code: 'notUtf8' }));
      }
      if (csv.length > MAX_CHARACTERS) return setError(t('tooBig'));
      const report = await checkEntryList(eventId, competitionId, csv);
      if (!report) return setError(t('failed'));
      setChecked({ name: file.name, csv, report });
      requestAnimationFrame(() => reportRef.current?.focus());
    });
  }

  function importAll() {
    if (!checked) return;
    startTransition(async () => {
      if (await importEntryList(eventId, competitionId, checked.csv)) return setError(t('failed'));
      setChecked(null);
      if (fileRef.current) fileRef.current.value = '';
    });
  }

  const rows = checked?.report.rows ?? [];
  const toFix = rows.filter((r) => r.problems.length > 0).length;
  const th = 'px-3 py-2 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-2 align-top';
  return (
    <div className="grid gap-4">
      <p className="max-w-3xl text-[14.5px] text-muted-foreground">{t('hint')}</p>
      <p className="text-[13.5px] text-muted-foreground">
        {t('columns')}:{' '}
        <code dir="ltr" className="text-[13px] text-foreground">
          bib, rider, rider_ar, rider_fei_id, rider_licence, horse, horse_ar, horse_fei_id,
          horse_passport, club, club_ar
        </code>
      </p>
      <a
        href="/entry-list-template.csv"
        download
        className="inline-flex items-center gap-1.5 justify-self-start text-[14px] font-semibold text-link hover:underline"
      >
        <Download aria-hidden="true" className="size-4" />
        {t('template')}
      </a>

      <form method="post" onSubmit={check} className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-file`} className={fieldLabel}>
            {t('file')}
          </label>
          <input
            ref={fileRef}
            id={`${id}-file`}
            type="file"
            accept=".csv,text/csv"
            required
            onChange={() => setChecked(null)}
            className="text-[14px] file:me-3 file:h-10 file:rounded-md file:border file:bg-card file:px-3 file:font-semibold file:text-foreground"
          />
        </div>
        <SubmitButton busy={pending}>{t('check')}</SubmitButton>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text"
        >
          {error}
        </p>
      )}

      {checked && (
        <section
          ref={reportRef}
          tabIndex={-1}
          aria-labelledby={`${id}-report`}
          className="grid gap-3 outline-none"
        >
          <h3 id={`${id}-report`} className="text-[19px] font-bold">
            {t('reportTitle', { file: checked.name })}
          </h3>
          {checked.report.fileProblems.length > 0 ? (
            <ul className="list-disc ps-5 font-semibold text-live-text">
              {checked.report.fileProblems.map((p) => (
                <li key={p.code}>{problemText(p)}</li>
              ))}
            </ul>
          ) : (
            <>
              <p className="font-semibold">{t('summary', { ready: rows.length - toFix, toFix })}</p>
              <div className="max-h-[480px] overflow-auto rounded-lg border bg-card">
                <table className="w-full min-w-[680px] border-collapse text-[14.5px]">
                  <thead className="sticky top-0 bg-card">
                    <tr>
                      <th className={th}>{t('line')}</th>
                      <th className={th}>{te('bib')}</th>
                      <th className={th}>{te('rider')}</th>
                      <th className={th}>{te('horse')}</th>
                      <th className={th}>{te('club')}</th>
                      <th className={th}>{t('result')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.line} className={cn(row.problems.length > 0 && 'bg-primary/5')}>
                        <td className={cn(td, 'tabular-nums')}>{row.line}</td>
                        <td className={cn(td, 'tabular-nums')}>{row.bib ?? '—'}</td>
                        <td className={td}>
                          <Matched name={row.rider.name} known={row.rider.known} />
                        </td>
                        <td className={td}>
                          <Matched name={row.horse.name} known={row.horse.known} />
                        </td>
                        <td className={td}>{row.club ? <bdi>{row.club}</bdi> : '—'}</td>
                        <td className={td}>
                          {row.problems.length === 0 ? (
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <Check aria-hidden="true" className="size-4" />
                              {t('ready')}
                            </span>
                          ) : (
                            <ul className="grid gap-0.5 font-semibold text-live-text">
                              {row.problems.map((p) => (
                                <li key={p.code}>{problemText(p, row.bib)}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {checked.report.canImport ? (
            <button
              type="button"
              disabled={pending}
              onClick={importAll}
              className={cn(primaryButton, 'justify-self-start')}
            >
              {t('importAll', { count: rows.length })}
            </button>
          ) : (
            <p className="text-[14.5px]">{t('fixFirst')}</p>
          )}
        </section>
      )}
    </div>
  );
}

/** A rider or horse name, marked as a profile already on Galopia or a new one. */
function Matched({ name, known }: { name: string; known: boolean }) {
  const t = useTranslations('entries.import');
  return (
    <span className="grid">
      <bdi className="font-semibold">{name || '—'}</bdi>
      {name && (
        <span className="text-[12.5px] text-muted-foreground">{known ? t('known') : t('new')}</span>
      )}
    </span>
  );
}
