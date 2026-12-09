import { z } from 'zod';
import { LocalizedText } from '../localized-text.js';

/** Why a row (or the whole file) can't be imported. The web app words each code. */
export const EntryProblem = z
  .object({
    code: z.enum([
      // the file
      'notUtf8',
      'unreadable',
      'empty',
      'missingColumns',
      'tooManyRows',
      // a row
      'riderMissing',
      'horseMissing',
      'badBib',
      'tooLong',
      'bibTwice',
      'bibTaken',
      'riderTwice',
      'riderEntered',
      'horseTwice',
      'horseEntered',
      'riderIdsConflict',
      'horseIdsConflict',
    ]),
    /** The other row involved (bibTwice, riderTwice, horseTwice), or where reading failed. */
    line: z.number().int().optional(),
    /** missingColumns: the columns, tooLong: the column. */
    columns: z.array(z.string()).optional(),
    /** tooManyRows */
    max: z.number().int().optional(),
  })
  .meta({ id: 'EntryProblem' });
export type EntryProblem = z.infer<typeof EntryProblem>;

export const EntryListFile = z.object({ csv: z.string().max(500_000) });
export type EntryListFile = z.infer<typeof EntryListFile>;

const Matched = z.object({ name: z.string(), known: z.boolean() });

export const ImportReport = z
  .object({
    fileProblems: z.array(EntryProblem),
    rows: z.array(
      z.object({
        line: z.number().int(),
        bib: z.number().int().nullable(),
        rider: Matched,
        horse: Matched,
        club: z.string().nullable(),
        problems: z.array(EntryProblem),
      }),
    ),
    canImport: z.boolean(),
  })
  .meta({ id: 'ImportReport' });
export type ImportReport = z.infer<typeof ImportReport>;

export const Entry = z
  .object({
    id: z.uuid(),
    bib: z.number().int().nullable(),
    status: z.enum(['ENTERED', 'WITHDRAWN']),
    rider: z.object({ id: z.uuid(), name: LocalizedText }),
    horse: z.object({ id: z.uuid(), name: LocalizedText }),
    club: LocalizedText.nullable(),
  })
  .meta({ id: 'Entry' });
export type Entry = z.infer<typeof Entry>;
export const EntryList = z.array(Entry);

const text = (max: number) => z.string().trim().max(max);
const optionalId = text(30).optional();

/** One entry typed in by the organiser: the same fields as a row of the entry list. */
export const EntryInput = z
  .object({
    bib: z.number().int().min(1).max(9999).nullable(),
    rider: z.object({
      name: text(100).min(1),
      nameAr: text(100).optional(),
      feiId: optionalId,
      licence: optionalId,
    }),
    horse: z.object({
      name: text(100).min(1),
      nameAr: text(100).optional(),
      feiId: optionalId,
      passport: optionalId,
    }),
    club: z.object({ name: text(100).min(1), nameAr: text(100).optional() }).nullable(),
  })
  .meta({ id: 'EntryInput' });
export type EntryInput = z.infer<typeof EntryInput>;

/** A change to one entry: its bib, or withdrawing it (and back). */
export const EntryChange = z
  .object({
    bib: z.number().int().min(1).max(9999).nullable().optional(),
    status: z.enum(['ENTERED', 'WITHDRAWN']).optional(),
  })
  .meta({ id: 'EntryChange' });
export type EntryChange = z.infer<typeof EntryChange>;
