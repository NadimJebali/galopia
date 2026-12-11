import { nameKey, Prisma, type Discipline, type LocalizedText } from '@galopia/db';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { logChanges } from '../changes/changes.js';
import { conflict } from '../database/conflict.js';
import { DatabaseService } from '../database/database.service.js';
import type {
  Entry,
  EntryChange,
  EntryInput,
  EntryProblem,
  ImportReport,
} from './entries.schemas.js';
import { orderEntries, toEntry, withNames } from './entries.js';
import { readEntryList, type EntryRow } from './entry-list.js';

type Db = Prisma.TransactionClient;

/** How riders and horses differ: the official numbers each is matched on. */
const KINDS = {
  rider: {
    ids: ['feiId', 'licence'],
    columns: { feiId: 'rider_fei_id', licence: 'rider_licence' },
  },
  horse: {
    ids: ['feiId', 'passport'],
    columns: { feiId: 'horse_fei_id', passport: 'horse_passport' },
  },
} as const;
type Kind = keyof typeof KINDS;
type Profile = {
  id: string;
  name: unknown;
  nameKey: string;
  clubId: string | null;
  discipline?: Discipline | null;
} & Partial<Record<'feiId' | 'licence' | 'passport', string | null>>;

/** A person or horse as a row describes them, and the profile they matched, if any. */
type Party = {
  name: string;
  nameAr: string;
  key: string;
  ids: Partial<Record<'feiId' | 'licence' | 'passport', string>>;
  match: Profile | null;
  conflict: boolean;
};
type Plan = {
  line: number;
  bib: number | null;
  rider: Party;
  horse: Party;
  club: { name: string; nameAr: string; key: string } | null;
  problems: EntryProblem[];
};

const localized = (name: string, nameAr: string): LocalizedText => ({
  en: name,
  fr: name,
  ar: nameAr || name,
});

/**
 * A competition's entries, as its event's organiser manages them. Every way in (the entry list,
 * one typed entry) goes through `plan`, which matches riders and horses to existing profiles and
 * lists what is wrong with each row before anything is saved.
 */
@Injectable()
export class EntriesService {
  constructor(private readonly db: DatabaseService) {}

  /** The competition, if it belongs to one of this organiser's events (404 otherwise). */
  private async competition(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      select: { id: true, discipline: true },
    });
    if (!competition) throw new NotFoundException('No such competition among your events');
    return { ...competition, eventId, organiserId };
  }

  async list(organiserId: string, eventId: string, competitionId: string): Promise<Entry[]> {
    await this.competition(organiserId, eventId, competitionId);
    return listEntries(this.db.client, competitionId);
  }

  async check(organiserId: string, eventId: string, competitionId: string, csv: string) {
    await this.competition(organiserId, eventId, competitionId);
    const { rows, fileProblems } = readEntryList(csv);
    return report(fileProblems, await plan(this.db.client, competitionId, rows));
  }

  /** Imports the whole entry list in one transaction, or nothing if any row has a problem. */
  async import(organiserId: string, eventId: string, competitionId: string, csv: string) {
    const competition = await this.competition(organiserId, eventId, competitionId);
    const { rows, fileProblems } = readEntryList(csv);
    await this.save(competition, async (tx) => {
      const plans = await plan(tx, competitionId, rows);
      if (!report(fileProblems, plans).canImport)
        throw new BadRequestException('The entry list has problems: check it first');
      return plans;
    });
    return this.list(organiserId, eventId, competitionId);
  }

  /** Adds one entry, matched like a row of the entry list. */
  async add(organiserId: string, eventId: string, competitionId: string, input: EntryInput) {
    const competition = await this.competition(organiserId, eventId, competitionId);
    const row: EntryRow = {
      line: 1,
      bib: input.bib === null ? '' : String(input.bib),
      rider: input.rider.name,
      rider_ar: input.rider.nameAr ?? '',
      rider_fei_id: input.rider.feiId ?? '',
      rider_licence: input.rider.licence ?? '',
      horse: input.horse.name,
      horse_ar: input.horse.nameAr ?? '',
      horse_fei_id: input.horse.feiId ?? '',
      horse_passport: input.horse.passport ?? '',
      club: input.club?.name ?? '',
      club_ar: input.club?.nameAr ?? '',
    };
    const [created] = await this.save(competition, async (tx) => {
      const plans = await plan(tx, competitionId, [row]);
      const problems = plans[0]!.problems;
      if (problems.length)
        throw new BadRequestException({ message: 'This entry has problems', problems });
      return plans;
    });
    return this.one(created!);
  }

  /** Changes an entry's bib, or withdraws or reinstates it. */
  async change(
    organiserId: string,
    eventId: string,
    competitionId: string,
    entryId: string,
    change: EntryChange,
  ) {
    await this.competition(organiserId, eventId, competitionId);
    const entry = await this.db.client.entry.findFirst({ where: { id: entryId, competitionId } });
    if (!entry) throw new NotFoundException('No such entry');
    const before = await this.one(entryId);
    try {
      return await this.db.client.$transaction(async (tx) => {
        const after = toEntry(
          await tx.entry.update({ where: { id: entryId }, data: change, include: withNames }),
        );
        await logChanges(tx, [
          {
            eventId,
            actorId: organiserId,
            subject: 'ENTRY',
            subjectId: entryId,
            action: 'UPDATED',
            before,
            after,
          },
        ]);
        return after;
      });
    } catch (error) {
      throw conflict(error, `Bib ${change.bib} is already taken in this competition`);
    }
  }

  private async one(id: string): Promise<Entry> {
    const entry = await this.db.client.entry.findUniqueOrThrow({
      where: { id },
      include: withNames,
    });
    return toEntry(entry);
  }

  /** Plans inside a transaction (so the checks see what is saved), then saves every row. */
  private async save(
    competition: { id: string; discipline: Discipline; eventId: string; organiserId: string },
    planned: (tx: Db) => Promise<Plan[]>,
  ) {
    try {
      return await this.db.client.$transaction(async (tx) => {
        const ids: string[] = [];
        for (const row of await planned(tx)) ids.push(await saveRow(tx, competition, row));
        const saved = await tx.entry.findMany({ where: { id: { in: ids } }, include: withNames });
        await logChanges(
          tx,
          saved.map((e) => ({
            eventId: competition.eventId,
            actorId: competition.organiserId,
            subject: 'ENTRY' as const,
            subjectId: e.id,
            action: 'CREATED' as const,
            after: toEntry(e),
          })),
        );
        return ids;
      });
    } catch (error) {
      // Someone else saved the same bib, rider or horse in the meantime.
      throw conflict(error, 'The entries changed while saving: check again');
    }
  }
}

export async function listEntries(db: Db, competitionId: string): Promise<Entry[]> {
  const entries = await db.entry.findMany({
    where: { competitionId },
    include: withNames,
    orderBy: orderEntries,
  });
  return entries.map(toEntry);
}

function report(fileProblems: EntryProblem[], plans: Plan[]): ImportReport {
  return {
    fileProblems,
    rows: plans.map((p) => ({
      line: p.line,
      bib: p.bib,
      rider: { name: p.rider.name, known: p.rider.match !== null },
      horse: { name: p.horse.name, known: p.horse.match !== null },
      club: p.club?.name ?? null,
      problems: p.problems,
    })),
    canImport: fileProblems.length === 0 && plans.every((p) => p.problems.length === 0),
  };
}

/** Matches every row to existing profiles and finds what is wrong with each. Saves nothing. */
async function plan(db: Db, competitionId: string, rows: EntryRow[]): Promise<Plan[]> {
  const entered = await db.entry.findMany({
    where: { competitionId },
    select: { bib: true, riderId: true, horseId: true },
  });
  const clubKeys = new Map(
    (await db.club.findMany({ select: { id: true, nameKey: true } })).map((c) => [c.id, c.nameKey]),
  );
  const candidates = {
    rider: await profiles(db, 'rider', rows),
    horse: await profiles(db, 'horse', rows),
  };

  const seen = {
    bib: new Map<number, number>(),
    rider: new Map<string, number>(),
    horse: new Map<string, number>(),
  };
  return rows.map((row) => {
    const problems: EntryProblem[] = [];
    const clubName = row.club;
    const club = clubName ? { name: clubName, nameAr: row.club_ar, key: nameKey(clubName) } : null;

    let bib: number | null = null;
    if (row.bib) {
      bib = /^\d{1,4}$/.test(row.bib) && Number(row.bib) > 0 ? Number(row.bib) : null;
      if (bib === null) problems.push({ code: 'badBib' });
    }
    const tooLong = (
      [
        ['rider', 100],
        ['rider_ar', 100],
        ['horse', 100],
        ['horse_ar', 100],
        ['club', 100],
        ['club_ar', 100],
        ['rider_fei_id', 30],
        ['rider_licence', 30],
        ['horse_fei_id', 30],
        ['horse_passport', 30],
      ] as const
    ).flatMap(([column, max]) => (row[column].length > max ? [column] : []));
    if (tooLong.length) problems.push({ code: 'tooLong', columns: tooLong });

    const party = (kind: Kind): Party => {
      const { ids: idNames, columns } = KINDS[kind];
      const name = row[kind];
      const ids: Party['ids'] = {};
      for (const id of idNames) {
        const value = row[columns[id as keyof typeof columns] as keyof EntryRow] as string;
        if (value) ids[id] = value;
      }
      const key = nameKey(name);
      const { match, conflict } = matchProfile(
        candidates[kind],
        ids,
        key,
        club?.key ?? null,
        clubKeys,
      );
      return { name, nameAr: row[`${kind}_ar`], key, ids, match, conflict };
    };
    const rider = party('rider');
    const horse = party('horse');

    if (!rider.key) problems.push({ code: 'riderMissing' });
    if (!horse.key) problems.push({ code: 'horseMissing' });
    if (rider.conflict) problems.push({ code: 'riderIdsConflict' });
    if (horse.conflict) problems.push({ code: 'horseIdsConflict' });

    if (bib !== null) {
      if (seen.bib.has(bib)) problems.push({ code: 'bibTwice', line: seen.bib.get(bib)! });
      else if (entered.some((e) => e.bib === bib)) problems.push({ code: 'bibTaken' });
      else seen.bib.set(bib, row.line);
    }
    for (const [kind, p] of [
      ['rider', rider],
      ['horse', horse],
    ] as const) {
      if (!p.key || p.conflict) continue;
      const identity = p.match ? `id:${p.match.id}` : identityOf(p, club?.key ?? null);
      if (seen[kind].has(identity))
        problems.push({ code: `${kind}Twice`, line: seen[kind].get(identity)! });
      else if (
        p.match &&
        entered.some((e) => (kind === 'rider' ? e.riderId : e.horseId) === p.match!.id)
      )
        problems.push({ code: `${kind}Entered` });
      else seen[kind].set(identity, row.line);
    }
    return { line: row.line, bib, rider, horse, club, problems };
  });
}

/** Profiles a row could match: those with one of the rows' numbers, or one of their names. */
async function profiles(db: Db, kind: Kind, rows: EntryRow[]): Promise<Profile[]> {
  const { ids, columns } = KINDS[kind];
  const or: object[] = [{ nameKey: { in: rows.map((r) => nameKey(r[kind])).filter(Boolean) } }];
  for (const id of ids) {
    const values = rows
      .map((r) => r[columns[id as keyof typeof columns] as keyof EntryRow] as string)
      .filter(Boolean);
    if (values.length) or.push({ [id]: { in: values } });
  }
  const where = { OR: or };
  return kind === 'rider'
    ? db.rider.findMany({ where, orderBy: { id: 'asc' } })
    : db.horse.findMany({ where, orderBy: { id: 'asc' } });
}

/**
 * An official number decides: the profile holding it is the one, unless the row's numbers point
 * to different profiles. Without a match by number, the same name in the same club is the same
 * rider or horse, as long as their numbers don't contradict the row's.
 */
function matchProfile(
  candidates: Profile[],
  ids: Party['ids'],
  key: string,
  clubKey: string | null,
  clubKeys: Map<string, string>,
): { match: Profile | null; conflict: boolean } {
  const entries = Object.entries(ids) as [keyof Party['ids'], string][];
  const byNumber = candidates.filter((c) => entries.some(([id, value]) => c[id] === value));
  const contradicts = (c: Profile) => entries.some(([id, value]) => c[id] && c[id] !== value);
  if (byNumber.length > 1) return { match: null, conflict: true };
  if (byNumber.length === 1)
    return contradicts(byNumber[0]!)
      ? { match: null, conflict: true }
      : { match: byNumber[0]!, conflict: false };
  const byName = candidates.find(
    (c) =>
      key &&
      c.nameKey === key &&
      (c.clubId ? clubKeys.get(c.clubId)! : null) === clubKey &&
      !contradicts(c),
  );
  return { match: byName ?? null, conflict: false };
}

/** Who a new rider or horse is, to spot the same one twice in a file. */
function identityOf(p: Party, clubKey: string | null) {
  const [first] = Object.entries(p.ids);
  return first ? `${first[0]}:${first[1]}` : `name:${p.key}|${clubKey ?? ''}`;
}

/** Saves one planned row: its club, rider and horse profiles (new or updated), and the entry. */
async function saveRow(
  tx: Db,
  { id: competitionId, discipline }: { id: string; discipline: Discipline },
  row: Plan,
): Promise<string> {
  const club = row.club
    ? await tx.club.upsert({
        where: { nameKey: row.club.key },
        update: {},
        create: { name: localized(row.club.name, row.club.nameAr), nameKey: row.club.key },
      })
    : null;
  const profile = (p: Party) => ({
    // A known profile keeps its numbers and gains any it lacked, and moves to the row's club.
    data: {
      ...Object.fromEntries(
        Object.entries(p.ids).filter(([id]) => !p.match?.[id as keyof Profile]),
      ),
      ...(club ? { clubId: club.id } : {}),
    },
    create: {
      name: localized(p.name, p.nameAr),
      nameKey: p.key,
      ...p.ids,
      clubId: club?.id ?? null,
    },
  });
  const r = profile(row.rider);
  const h = profile(row.horse);
  const rider = row.rider.match
    ? await tx.rider.update({ where: { id: row.rider.match.id }, data: r.data })
    : await tx.rider.create({ data: r.create });
  // A horse competes in the discipline of its first competition.
  const horse = row.horse.match
    ? await tx.horse.update({
        where: { id: row.horse.match.id },
        data: { ...h.data, ...(row.horse.match.discipline ? {} : { discipline }) },
      })
    : await tx.horse.create({ data: { ...h.create, discipline } });
  const entry = await tx.entry.create({
    data: {
      competitionId,
      bib: row.bib,
      riderId: rider.id,
      horseId: horse.id,
      clubId: club?.id ?? null,
    },
  });
  return entry.id;
}
