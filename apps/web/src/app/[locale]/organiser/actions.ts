'use server';

import { hasLocale } from 'next-intl';
import { refresh } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  apiAsVisitor,
  type ArenaInput,
  type CorrectionInput,
  type CourseInput,
  type EntryChange,
  type EntryInput,
  type EntryProblem,
  type EventInput,
  type ImportReport,
  type OfficialInvite,
  type RaceCardInput,
  type RaceResultInput,
  type RoundInput,
} from '@/lib/api/client';

/**
 * Creates the event (no id) or saves its changes, as the signed-in visitor: the API checks
 * their role, that the event is theirs, and the input. On success, back to their events.
 * The page passes its language: server actions can't read it from the address (root params).
 */
export async function saveEvent(
  locale: string,
  id: string | null,
  input: EventInput,
): Promise<{ error: 'forbidden' | 'generic' }> {
  const api = await apiAsVisitor();
  const { response } = id
    ? await api.PUT('/organiser/events/{id}', { params: { path: { id } }, body: input })
    : await api.POST('/organiser/events', { body: input });
  if (!response.ok) {
    return { error: response.status === 401 || response.status === 403 ? 'forbidden' : 'generic' };
  }
  return redirect({ href: '/organiser', locale: known(locale) });
}

const known = (locale: string) =>
  hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;

/** Saves an endurance competition's course and rules, then returns to its event's form. */
export async function saveCourse(
  locale: string,
  eventId: string,
  competitionId: string,
  input: CourseInput,
): Promise<{ error: 'invalid' | 'generic'; message?: string }> {
  const api = await apiAsVisitor();
  const { response, error } = await api.PUT(
    '/organiser/events/{id}/competitions/{competitionId}/course',
    {
      params: { path: { id: eventId, competitionId } },
      body: input,
    },
  );
  if (!response.ok) {
    const message = (error as { message?: string } | undefined)?.message;
    return response.status === 400 ? { error: 'invalid', message } : { error: 'generic' };
  }
  return redirect({ href: `/organiser/events/${eventId}`, locale: known(locale) });
}

const entriesPath = '/organiser/events/{id}/competitions/{competitionId}/entries' as const;
const at = (id: string, competitionId: string) => ({ params: { path: { id, competitionId } } });

/** Checks an entry list row by row. Saves nothing. */
export async function checkEntryList(
  eventId: string,
  competitionId: string,
  csv: string,
): Promise<ImportReport | null> {
  const api = await apiAsVisitor();
  const { data } = await api.POST(`${entriesPath}/import/check`, {
    ...at(eventId, competitionId),
    body: { csv },
  });
  return data ?? null;
}

/** Imports the whole entry list, or nothing (the API checks it again first). */
export async function importEntryList(
  eventId: string,
  competitionId: string,
  csv: string,
): Promise<'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.POST(`${entriesPath}/import`, {
    ...at(eventId, competitionId),
    body: { csv },
  });
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

export async function addEntry(
  eventId: string,
  competitionId: string,
  input: EntryInput,
): Promise<{ problems: EntryProblem[] } | 'failed' | null> {
  const api = await apiAsVisitor();
  const { response, error } = await api.POST(entriesPath, {
    ...at(eventId, competitionId),
    body: input,
  });
  if (response.status === 400) {
    const problems = (error as { problems?: EntryProblem[] } | undefined)?.problems;
    if (problems) return { problems };
  }
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

/** Changes an entry's bib, or withdraws or reinstates it. */
export async function changeEntry(
  eventId: string,
  competitionId: string,
  entryId: string,
  change: EntryChange,
): Promise<'bibTaken' | 'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.PATCH(`${entriesPath}/{entryId}`, {
    params: { path: { id: eventId, competitionId, entryId } },
    body: change,
  });
  if (response.status === 409) return 'bibTaken';
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

const officialsPath = '/organiser/events/{id}/competitions/{competitionId}/officials';

/** Invites a number to a gate; the API texts it. */
export async function inviteOfficial(
  eventId: string,
  competitionId: string,
  invite: OfficialInvite,
): Promise<'taken' | 'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.POST(officialsPath, {
    ...at(eventId, competitionId),
    body: invite,
  });
  if (response.status === 409) return 'taken';
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

export async function removeOfficial(
  eventId: string,
  competitionId: string,
  assignmentId: string,
): Promise<'failed' | null> {
  const api = await apiAsVisitor();
  const { response } = await api.DELETE(`${officialsPath}/{assignmentId}`, {
    params: { path: { id: eventId, competitionId, assignmentId } },
  });
  if (!response.ok) return 'failed';
  refresh();
  return null;
}

/**
 * Starts or closes a competition. Closing an endurance ride freezes its standings as the final
 * results. Answers 'conflict' when the competition was already started or closed meanwhile.
 */
export async function changeCompetition(
  eventId: string,
  competitionId: string,
  change: 'start' | 'close',
): Promise<{ error: 'conflict' | 'invalid' | 'generic'; message?: string } | null> {
  const api = await apiAsVisitor();
  const { response, error } = await api.POST(
    `/organiser/events/{id}/competitions/{competitionId}/${change}`,
    at(eventId, competitionId),
  );
  if (!response.ok) {
    const message = (error as { message?: string } | undefined)?.message;
    if (response.status === 409) return { error: 'conflict', message };
    return response.status === 400 ? { error: 'invalid', message } : { error: 'generic' };
  }
  refresh();
  return null;
}

/**
 * Corrects a gate record of a live competition: a new record supersedes it. Answers 'conflict'
 * when it was corrected meanwhile or the competition isn't live, with the API's reason.
 */
export async function correctRecord(
  eventId: string,
  competitionId: string,
  recordId: string,
  correction: CorrectionInput,
): Promise<{ error: 'conflict' | 'generic'; message?: string } | null> {
  const api = await apiAsVisitor();
  const { response, error } = await api.POST(
    '/organiser/events/{id}/competitions/{competitionId}/records/{recordId}/correction',
    { params: { path: { id: eventId, competitionId, recordId } }, body: correction },
  );
  if (!response.ok) {
    const message = (error as { message?: string } | undefined)?.message;
    return response.status === 409 || response.status === 400
      ? { error: 'conflict', message }
      : { error: 'generic' };
  }
  refresh();
  return null;
}

type Failure = { error: 'invalid' | 'generic'; message?: string };
const failure = (response: Response, error: unknown): Failure => {
  const message = (error as { message?: string } | undefined)?.message;
  return response.status === 400 || response.status === 409
    ? { error: 'invalid', message }
    : { error: 'generic' };
};

/** Saves a show-jumping class's course and plan, then returns to its event's form. */
export async function saveArena(
  locale: string,
  eventId: string,
  competitionId: string,
  input: ArenaInput,
): Promise<Failure> {
  const api = await apiAsVisitor();
  const { response, error } = await api.PUT(
    '/organiser/events/{id}/competitions/{competitionId}/arena',
    { ...at(eventId, competitionId), body: input },
  );
  if (!response.ok) return failure(response, error);
  return redirect({ href: `/organiser/events/${eventId}`, locale: known(locale) });
}

/** Sets a show-jumping class's start order: every horse entered, once each. */
export async function saveStartOrder(
  eventId: string,
  competitionId: string,
  entryIds: string[],
): Promise<Failure | null> {
  const api = await apiAsVisitor();
  const { response, error } = await api.PUT(
    '/organiser/events/{id}/competitions/{competitionId}/start-order',
    { ...at(eventId, competitionId), body: { entryIds } },
  );
  if (!response.ok) return failure(response, error);
  refresh();
  return null;
}

const roundPath = '/organiser/events/{id}/competitions/{competitionId}/jumping/{entryId}/{round}';

/** Enters or corrects a pair's round (null input: takes it back) while the class is live. */
export async function saveRound(
  eventId: string,
  competitionId: string,
  entryId: string,
  round: 'round-1' | 'jump-off',
  input: RoundInput | null,
): Promise<Failure | null> {
  const api = await apiAsVisitor();
  const params = { path: { id: eventId, competitionId, entryId, round } };
  const { response, error } = input
    ? await api.PUT(roundPath, { params, body: input })
    : await api.DELETE(roundPath, { params });
  if (!response.ok) return failure(response, error);
  refresh();
  return null;
}

/** Saves a race's card, then returns to its event's form. */
export async function saveRaceCard(
  locale: string,
  eventId: string,
  competitionId: string,
  input: RaceCardInput,
): Promise<Failure> {
  const api = await apiAsVisitor();
  const { response, error } = await api.PUT(
    '/organiser/events/{id}/competitions/{competitionId}/race-card',
    { ...at(eventId, competitionId), body: input },
  );
  if (!response.ok) return failure(response, error);
  return redirect({ href: `/organiser/events/${eventId}`, locale: known(locale) });
}

/** Enters or corrects a race's result (null: takes it back) while the race is live. */
export async function saveRaceResult(
  eventId: string,
  competitionId: string,
  input: RaceResultInput | null,
): Promise<Failure | null> {
  const api = await apiAsVisitor();
  const path = '/organiser/events/{id}/competitions/{competitionId}/race-result' as const;
  const { response, error } = input
    ? await api.PUT(path, { ...at(eventId, competitionId), body: input })
    : await api.DELETE(path, at(eventId, competitionId));
  if (!response.ok) return failure(response, error);
  refresh();
  return null;
}
