'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { addEntry } from '@/app/[locale]/organiser/actions';
import { SubmitButton } from '@/components/auth/fields';
import type { EntryInput, EntryProblem } from '@/lib/api/client';
import { useProblemText } from './entry-problems';
import { control, fieldLabel } from './styles';

const FIELDS = {
  rider: ['name', 'nameAr', 'feiId', 'licence'],
  horse: ['name', 'nameAr', 'feiId', 'passport'],
  club: ['name', 'nameAr'],
} as const;
type Group = keyof typeof FIELDS;
type Draft = { [G in Group]: Record<(typeof FIELDS)[G][number], string> } & { bib: string };

const empty = (): Draft => ({
  rider: { name: '', nameAr: '', feiId: '', licence: '' },
  horse: { name: '', nameAr: '', feiId: '', passport: '' },
  club: { name: '', nameAr: '' },
  bib: '',
});
/** The fields left empty are left out. */
const filled = <T extends Record<string, string>>(group: T) =>
  Object.fromEntries(Object.entries(group).filter(([, v]) => v.trim() !== '')) as Partial<T>;

/** One entry typed in, matched to existing riders and horses like a row of the entry list. */
export function EntryAdd({ eventId, competitionId }: { eventId: string; competitionId: string }) {
  const t = useTranslations('entries.add');
  const problemText = useProblemText();
  const id = useId();
  const [draft, setDraft] = useState(empty);
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLDivElement>(null);

  const show = (found: string[]) => {
    setProblems(found);
    if (found.length) requestAnimationFrame(() => alertRef.current?.focus());
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const bib = draft.bib.trim() === '' ? null : Number(draft.bib);
    const found: EntryProblem[] = [];
    if (!draft.rider.name.trim()) found.push({ code: 'riderMissing' });
    if (!draft.horse.name.trim()) found.push({ code: 'horseMissing' });
    if (bib !== null && !(Number.isInteger(bib) && bib >= 1 && bib <= 9999))
      found.push({ code: 'badBib' });
    if (found.length) return show(found.map((p) => problemText(p, bib)));

    const input: EntryInput = {
      bib,
      rider: { ...filled(draft.rider), name: draft.rider.name },
      horse: { ...filled(draft.horse), name: draft.horse.name },
      club: draft.club.name.trim() ? { ...filled(draft.club), name: draft.club.name } : null,
    };
    startTransition(async () => {
      const result = await addEntry(eventId, competitionId, input);
      if (result === 'failed') return show([t('failed')]);
      if (result) return show(result.problems.map((p) => problemText(p, bib)));
      setDraft(empty());
      show([]);
    });
  }

  const input = (group: Group, field: string) => {
    const fid = `${id}-${group}-${field}`;
    const value = (draft[group] as Record<string, string>)[field] ?? '';
    return (
      <div key={field} className="grid gap-1.5">
        <label htmlFor={fid} className={fieldLabel}>
          {t(field as 'name')}
        </label>
        <input
          id={fid}
          value={value}
          maxLength={field === 'name' || field === 'nameAr' ? 100 : 30}
          dir={field === 'nameAr' ? 'rtl' : field === 'name' ? 'auto' : 'ltr'}
          lang={field === 'nameAr' ? 'ar' : undefined}
          onChange={(e) =>
            setDraft((d) => ({ ...d, [group]: { ...d[group], [field]: e.target.value } }))
          }
          className={control}
        />
      </div>
    );
  };

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      <p className="text-[14px] text-muted-foreground">{t('optional')}</p>
      {problems.length > 0 && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text outline-none"
        >
          <ul className="list-disc ps-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {(Object.keys(FIELDS) as Group[]).map((group) => (
        <fieldset
          key={group}
          className="grid grid-cols-2 gap-3 rounded-lg border bg-card p-4 max-[600px]:grid-cols-1"
        >
          <legend className="px-1 font-heading text-[17px] font-bold">{t(group)}</legend>
          {FIELDS[group].map((field) => input(group, field))}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-bib`} className={fieldLabel}>
            {t('bib')}
          </label>
          <input
            id={`${id}-bib`}
            type="number"
            inputMode="numeric"
            dir="ltr"
            min="1"
            max="9999"
            value={draft.bib}
            onChange={(e) => setDraft((d) => ({ ...d, bib: e.target.value }))}
            className={`${control} w-[120px] tabular-nums`}
          />
        </div>
        <SubmitButton busy={pending}>{t('submit')}</SubmitButton>
      </div>
    </form>
  );
}
