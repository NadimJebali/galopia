import { useTranslations } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AccessNotice } from '@/components/access-notice';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { apiAsVisitor, type Change, type Entry, type OrganiserEvent } from '@/lib/api/client';
import { requireRole } from '@/lib/api/session';
import { formatDate } from '@/lib/dates';

type Props = PageProps<'/[locale]/organiser/events/[id]/history'>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function HistoryPage({ params, searchParams }: Props) {
  const t = useTranslations('organiser');
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-7 pt-[22px] pb-12 max-[900px]:px-3.5">
      <Suspense fallback={<p className="text-muted-foreground">{t('loading')}</p>}>
        <History params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function History({ params, searchParams }: Props) {
  if ((await requireRole('organiser')) === 'forbidden') return <AccessNotice area="organiser" />;
  const { id } = await params;
  const before = (await searchParams).before;
  // Older changes start after the last change of the page before (any other value: the newest).
  const query = typeof before === 'string' && UUID.test(before) ? { before } : {};
  const api = await apiAsVisitor();
  const [{ data: event }, { data: changes }, locale] = await Promise.all([
    api.GET('/organiser/events/{id}', { params: { path: { id } } }),
    api.GET('/organiser/events/{id}/changes', { params: { path: { id }, query } }),
    getLocale() as Promise<Locale>,
  ]);
  if (!event || !changes) notFound(); // missing, or someone else's
  // The horses of every competition, to name the horse a gate record is about.
  const lists = await Promise.all(
    event.competitions.map(
      async (c) =>
        (
          await api.GET('/organiser/events/{id}/competitions/{competitionId}/entries', {
            params: { path: { id, competitionId: c.id } },
          })
        ).data ?? [],
    ),
  );
  return (
    <HistoryView
      event={event}
      changes={changes.items}
      older={changes.next}
      newest={'before' in query}
      entries={new Map(lists.flat().map((e) => [e.id, e]))}
      locale={locale}
    />
  );
}

/** Keys that identify rather than describe: not shown as changes. */
const HIDDEN = new Set(['id', 'entryId', 'gateId', 'competitionId', 'eventId', 'slug', 'kind']);

function HistoryView({
  event,
  changes,
  older,
  newest,
  entries,
  locale,
}: {
  event: OrganiserEvent;
  changes: Change[];
  /** Where older changes start, if there are any. */
  older: string | null;
  /** Whether this page is of older changes, so it links back to the newest. */
  newest: boolean;
  entries: Map<string, Entry>;
  locale: Locale;
}) {
  const t = useTranslations('organiser.history');
  const tg = useTranslations('officials.gatePage');
  const th = 'px-3 py-2.5 text-start text-[12.5px] font-bold tracking-wide text-ink-soft uppercase';
  const td = 'border-t px-3 py-3 align-top';

  /** A value as the history shows it: a time, a name in the reader's language, a count. */
  const shown = (v: unknown): string => {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return t(v ? 'yes' : 'no');
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') {
      if (/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v))
        return formatDate(locale, v, {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        });
      return t.has(`values.${v}`) ? t(`values.${v}` as 'values.LIVE') : v;
    }
    if (Array.isArray(v)) return String(v.length);
    if (typeof v === 'object' && locale in v) return String((v as Record<string, unknown>)[locale]);
    return t('changed');
  };
  /** What changed, field by field; nothing for a creation (all of it is new). */
  const differences = (c: Change) => {
    if (!c.before || !c.after) return [];
    const keys = [...new Set([...Object.keys(c.before), ...Object.keys(c.after)])];
    return keys.flatMap((key) => {
      if (HIDDEN.has(key)) return [];
      const [was, is] = [c.before?.[key], c.after?.[key]];
      if (JSON.stringify(was) === JSON.stringify(is)) return [];
      const label = t.has(`fields.${key}`) ? t(`fields.${key}` as 'fields.status') : key;
      const nested = typeof is === 'object' && is !== null && !Array.isArray(is) && !(locale in is);
      if (nested) return [`${label}: ${t('changed')}`];
      return shown(was) === shown(is) ? [] : [`${label}: ${shown(was)} → ${shown(is)}`];
    });
  };
  /** What a change is about: the competition, the horse, the kind of record. */
  const about = (c: Change) => {
    const values = (c.after ?? c.before ?? {}) as Record<string, unknown>;
    if (c.subject === 'COMPETITION')
      return event.competitions.find((x) => x.id === c.subjectId)?.class ?? null;
    const entryId = c.subject === 'ENTRY' ? c.subjectId : (values.entryId as string | undefined);
    const entry = entryId ? entries.get(entryId) : undefined;
    const horse = entry && `${t('bib', { bib: entry.bib ?? '—' })} · ${entry.horse.name[locale]}`;
    if (c.subject === 'GATE_RECORD') {
      const kind = values.kind as string | undefined;
      return [kind && tg(`kinds.${kind}` as 'kinds.ARRIVAL'), horse].filter(Boolean).join(' · ');
    }
    return horse ?? null;
  };

  return (
    <div className="grid gap-6">
      <nav className="text-[14px]">
        <Link
          href={`/organiser/events/${event.id}`}
          className="font-semibold text-link hover:underline"
        >
          {t('back')}
        </Link>
      </nav>
      <header className="grid gap-1">
        <h1 id="history" className="text-[44px] leading-tight font-bold max-[900px]:text-[32px]">
          {t('title')}
        </h1>
        <p className="text-muted-foreground">
          <bdi>{event.name[locale]}</bdi>
        </p>
        <p className="mt-1 max-w-[70ch] text-[14.5px]">{t('intro')}</p>
      </header>
      {changes.length === 0 ? (
        <p className="rounded-[10px] border bg-card p-6">{t('empty')}</p>
      ) : (
        <div className="overflow-x-auto rounded-[10px] border bg-card">
          <table aria-labelledby="history" className="w-full border-collapse text-[15px]">
            <thead>
              <tr>
                <th className={th}>{t('when')}</th>
                <th className={th}>{t('who')}</th>
                <th className={th}>{t('what')}</th>
                <th className={th}>{t('changes')}</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((c) => {
                const detail = about(c);
                const diff = differences(c);
                return (
                  <tr key={c.id}>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>
                      {formatDate(locale, c.at, {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hourCycle: 'h23',
                      })}
                    </td>
                    <td className={td}>
                      <bdi>{c.actor.name}</bdi>
                    </td>
                    <td className={td}>
                      <b className="block font-semibold">
                        {t(`actions.${c.subject}.${c.action}` as 'actions.EVENT.CREATED')}
                      </b>
                      {detail && (
                        <span className="text-[13.5px] text-muted-foreground">
                          <bdi>{detail}</bdi>
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      {diff.length > 0 ? (
                        <ul className="grid gap-0.5 text-[14px]">
                          {diff.map((d) => (
                            <li key={d}>
                              <bdi>{d}</bdi>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(older || newest) && (
        <nav aria-label={t('title')} className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          {newest && (
            <Link
              href={`/organiser/events/${event.id}/history`}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('newest')}
            </Link>
          )}
          {older && (
            <Link
              href={{ pathname: `/organiser/events/${event.id}/history`, query: { before: older } }}
              className="text-[14px] font-semibold text-link hover:underline"
            >
              {t('older')}
            </Link>
          )}
          <span className="text-[13px] text-muted-foreground">{t('pageNote')}</span>
        </nav>
      )}
    </div>
  );
}
