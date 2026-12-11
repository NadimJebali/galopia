'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { SubmitButton } from '@/components/auth/fields';
import { Link } from '@/i18n/navigation';
import type { EventInput, OrganiserEvent } from '@/lib/api/client';
import { control, fieldLabel, quietButton } from './styles';

const LANGUAGES = ['en', 'fr', 'ar'] as const;
type Lang = (typeof LANGUAGES)[number];
type Texts = Record<Lang, string>;
type Discipline = EventInput['competitions'][number]['discipline'];

type CompetitionDraft = {
  key: string; // stable across edits, for React and for labels
  id?: string;
  discipline: Discipline;
  class: string;
  distanceKm: string;
  startsAt: string;
};
type Draft = Omit<EventInput, 'competitions' | 'governorate'> & {
  governorate: string;
  competitions: CompetitionDraft[];
};

type Problem =
  | 'name'
  | 'venue'
  | 'governorate'
  | 'dates'
  | 'order'
  | 'competitions'
  | 'competitionIncomplete'
  | 'competitionOutside'
  | 'distance'
  | 'forbidden'
  | 'generic';

const empty: Texts = { en: '', fr: '', ar: '' };
let nextKey = 0;
const newCompetition = (discipline: Discipline = 'ENDURANCE'): CompetitionDraft => ({
  key: `c${nextKey++}`,
  discipline,
  class: '',
  distanceKm: '',
  startsAt: '',
});

function toDraft(event?: OrganiserEvent): Draft {
  if (!event) {
    return {
      name: { ...empty },
      venue: { ...empty },
      description: { ...empty },
      governorate: '',
      startDate: '',
      endDate: '',
      competitions: [newCompetition()],
    };
  }
  return {
    ...event,
    competitions: event.competitions.map((c) => ({
      ...c,
      key: c.id,
      distanceKm: c.distanceKm === null ? '' : String(c.distanceKm),
    })),
  };
}

/** The same rules the API applies, checked first so the organiser hears them in their language. */
function problems(d: Draft): Problem[] {
  const found = new Set<Problem>();
  const complete = (t: Texts) => LANGUAGES.every((l) => t[l].trim());
  if (!complete(d.name)) found.add('name');
  if (!complete(d.venue)) found.add('venue');
  if (!d.governorate) found.add('governorate');
  if (!d.startDate || !d.endDate) found.add('dates');
  else if (d.endDate < d.startDate) found.add('order');
  if (d.competitions.length === 0) found.add('competitions');
  for (const c of d.competitions) {
    if (!c.class.trim() || !c.startsAt) found.add('competitionIncomplete');
    else if (
      d.startDate &&
      d.endDate &&
      (c.startsAt.slice(0, 10) < d.startDate || c.startsAt.slice(0, 10) > d.endDate)
    )
      found.add('competitionOutside');
    if (c.distanceKm && !(Number(c.distanceKm) > 0)) found.add('distance');
  }
  return [...found];
}

const toInput = (d: Draft): EventInput => ({
  ...d,
  governorate: d.governorate as EventInput['governorate'],
  competitions: d.competitions.map((c) => ({
    id: c.id,
    discipline: c.discipline,
    class: c.class,
    distanceKm: c.distanceKm ? Number(c.distanceKm) : null,
    startsAt: c.startsAt,
  })),
});

export function EventForm({
  event,
  governorates,
  disciplines,
  save,
}: {
  event?: OrganiserEvent;
  governorates: { code: string; name: string }[];
  disciplines: { code: Discipline; name: string }[];
  save: (
    locale: string,
    id: string | null,
    input: EventInput,
  ) => Promise<{ error: 'forbidden' | 'generic' }>;
}) {
  const t = useTranslations('organiser');
  const tc = useTranslations('course');
  const ta = useTranslations('organiser.arena');
  const trc = useTranslations('organiser.raceCard');
  const to = useTranslations('officials.organiser');
  const te = useTranslations('entries');
  const locale = useLocale();
  const [draft, setDraft] = useState(() => toDraft(event));
  const [errors, setErrors] = useState<Problem[]>([]);
  const [pending, startTransition] = useTransition();
  const alertRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (errors.length) alertRef.current?.focus();
  }, [errors]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setText = (key: 'name' | 'venue' | 'description', lang: Lang, value: string) =>
    setDraft((d) => ({ ...d, [key]: { ...d[key], [lang]: value } }));
  const setCompetition = (key: string, change: Partial<CompetitionDraft>) =>
    set(
      'competitions',
      draft.competitions.map((c) => (c.key === key ? { ...c, ...change } : c)),
    );

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = problems(draft);
    setErrors(found);
    if (found.length) return;
    startTransition(async () => {
      const result = await save(locale, event?.id ?? null, toInput(draft));
      if (result) setErrors([result.error]);
    });
  }

  const textFields = (
    key: 'name' | 'venue' | 'description',
    label: 'nameIn' | 'venueIn' | 'descriptionIn',
  ) => (
    <div className="grid grid-cols-3 gap-3 max-[760px]:grid-cols-1">
      {LANGUAGES.map((lang) => {
        const inputId = `${id}-${key}-${lang}`;
        const props = {
          id: inputId,
          value: draft[key][lang],
          lang,
          dir: lang === 'ar' ? 'rtl' : 'ltr',
          onChange: (e: { target: { value: string } }) => setText(key, lang, e.target.value),
        } as const;
        return (
          <div key={lang} className="grid content-start gap-1.5">
            <label htmlFor={inputId} className={fieldLabel}>
              {t(label, { language: t(`languages.${lang}`) })}
            </label>
            {key === 'description' ? (
              <textarea {...props} rows={4} className={`${control} h-auto py-2.5`} />
            ) : (
              <input {...props} className={control} />
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-8">
      {errors.length > 0 && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-[14px] font-semibold text-live-text outline-none"
        >
          <p>{t('errors.title')}</p>
          <ul className="mt-1 list-disc ps-5">
            {errors.map((problem) => (
              <li key={problem}>{t(`errors.${problem}`)}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="grid gap-4" aria-labelledby={`${id}-event`}>
        <h2 id={`${id}-event`} className="text-[24px] font-bold">
          {t('eventSection')}
        </h2>
        {textFields('name', 'nameIn')}
        {textFields('venue', 'venueIn')}
        <div className="grid grid-cols-3 gap-3 max-[760px]:grid-cols-1">
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-gov`} className={fieldLabel}>
              {t('governorate')}
            </label>
            <select
              id={`${id}-gov`}
              value={draft.governorate}
              onChange={(e) => set('governorate', e.target.value)}
              className={control}
            >
              <option value="">{t('chooseGovernorate')}</option>
              {governorates.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-start`} className={fieldLabel}>
              {t('firstDay')}
            </label>
            <input
              id={`${id}-start`}
              type="date"
              value={draft.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              className={control}
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-end`} className={fieldLabel}>
              {t('lastDay')}
            </label>
            <input
              id={`${id}-end`}
              type="date"
              value={draft.endDate}
              min={draft.startDate || undefined}
              onChange={(e) => set('endDate', e.target.value)}
              className={control}
            />
          </div>
        </div>
        {textFields('description', 'descriptionIn')}
      </section>

      <section className="grid gap-4" aria-labelledby={`${id}-competitions`}>
        <div>
          <h2 id={`${id}-competitions`} className="text-[24px] font-bold">
            {t('competitionsSection')}
          </h2>
          <p className="text-[14px] text-muted-foreground">{t('competitionsHint')}</p>
        </div>
        {draft.competitions.map((c, index) => {
          const cid = `${id}-${c.key}`;
          return (
            <fieldset key={c.key} className="grid gap-3 rounded-lg border bg-card p-4">
              <legend className="px-1 font-heading text-[17px] font-bold">
                {t('competition', { n: index + 1 })}
              </legend>
              <div className="grid grid-cols-[1fr_1.4fr_0.8fr_1.3fr] gap-3 max-[760px]:grid-cols-2">
                <div className="grid gap-1.5">
                  <label htmlFor={`${cid}-discipline`} className={fieldLabel}>
                    {t('discipline')}
                  </label>
                  <select
                    id={`${cid}-discipline`}
                    value={c.discipline}
                    onChange={(e) =>
                      setCompetition(c.key, { discipline: e.target.value as Discipline })
                    }
                    className={control}
                  >
                    {disciplines.map(({ code, name }) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <label htmlFor={`${cid}-class`} className={fieldLabel}>
                    {t('class')}
                  </label>
                  <input
                    id={`${cid}-class`}
                    value={c.class}
                    placeholder={t('classPlaceholder')}
                    onChange={(e) => setCompetition(c.key, { class: e.target.value })}
                    className={control}
                  />
                </div>
                <div className="grid gap-1.5">
                  <label htmlFor={`${cid}-distance`} className={fieldLabel}>
                    {t('distance')}
                  </label>
                  <input
                    id={`${cid}-distance`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    dir="ltr"
                    value={c.distanceKm}
                    onChange={(e) => setCompetition(c.key, { distanceKm: e.target.value })}
                    className={control}
                  />
                </div>
                <div className="grid gap-1.5">
                  <label htmlFor={`${cid}-starts`} className={fieldLabel}>
                    {t('starts')}{' '}
                    <span className="font-normal text-muted-foreground">({t('startsHint')})</span>
                  </label>
                  <input
                    id={`${cid}-starts`}
                    type="datetime-local"
                    dir="ltr"
                    value={c.startsAt}
                    min={draft.startDate ? `${draft.startDate}T00:00` : undefined}
                    onChange={(e) => setCompetition(c.key, { startsAt: e.target.value })}
                    className={control}
                  />
                </div>
              </div>
              {event && c.id && (
                <span className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] font-semibold">
                  {c.discipline === 'ENDURANCE' && (
                    <Link
                      href={`/organiser/events/${event.id}/competitions/${c.id}/course`}
                      className="text-link hover:underline"
                    >
                      {tc('link')}
                    </Link>
                  )}
                  {c.discipline === 'RACING' && (
                    <Link
                      href={`/organiser/events/${event.id}/competitions/${c.id}/race-card`}
                      className="text-link hover:underline"
                    >
                      {trc('link')}
                    </Link>
                  )}
                  {c.discipline === 'SHOW_JUMPING' && (
                    <Link
                      href={`/organiser/events/${event.id}/competitions/${c.id}/arena`}
                      className="text-link hover:underline"
                    >
                      {ta('link')}
                    </Link>
                  )}
                  {c.discipline === 'ENDURANCE' && (
                    <Link
                      href={`/organiser/events/${event.id}/competitions/${c.id}/officials`}
                      className="text-link hover:underline"
                    >
                      {to('link')}
                    </Link>
                  )}
                  <Link
                    href={`/organiser/events/${event.id}/competitions/${c.id}/entries`}
                    className="text-link hover:underline"
                  >
                    {te('link')}
                  </Link>
                </span>
              )}
              {draft.competitions.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    set(
                      'competitions',
                      draft.competitions.filter((x) => x.key !== c.key),
                    )
                  }
                  className="inline-flex items-center gap-1.5 justify-self-start text-[13.5px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t('remove')}
                </button>
              )}
            </fieldset>
          );
        })}
        <button
          type="button"
          onClick={() =>
            set('competitions', [
              ...draft.competitions,
              newCompetition(draft.competitions.at(-1)?.discipline),
            ])
          }
          className={`${quietButton} justify-self-start`}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('add')}
        </button>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t pt-5">
        <SubmitButton busy={pending}>{event ? t('save') : t('create')}</SubmitButton>
        <Link href="/organiser" className="font-semibold text-muted-foreground hover:underline">
          {t('cancel')}
        </Link>
      </div>
    </form>
  );
}
