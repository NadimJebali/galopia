import { CsvError, parse } from 'csv-parse/sync';
import type { EntryProblem } from './entries.schemas.js';

/** The columns of an entry list, in the order of the template. Only rider and horse are required. */
export const COLUMNS = [
  'bib',
  'rider',
  'rider_ar',
  'rider_fei_id',
  'rider_licence',
  'horse',
  'horse_ar',
  'horse_fei_id',
  'horse_passport',
  'club',
  'club_ar',
] as const;
const REQUIRED = ['rider', 'horse'] as const;
export const MAX_ROWS = 500;

export type Column = (typeof COLUMNS)[number];
/** One row as written, every field trimmed ('' when empty), with its line in the file. */
export type EntryRow = { line: number } & Record<Column, string>;

const header = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

/**
 * Reads an entry list. Commas, semicolons (as Excel saves in French) and tabs all work, and
 * headers are matched without regard to case; unknown columns are ignored.
 */
export function readEntryList(text: string): { rows: EntryRow[]; fileProblems: EntryProblem[] } {
  const fail = (problem: EntryProblem) => ({ rows: [], fileProblems: [problem] });
  if (text.includes('�')) return fail({ code: 'notUtf8' });
  const body = text.replace(/^﻿/, '');
  const first = body.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [',', ';', '\t'].reduce((best, d) =>
    first.split(d).length > first.split(best).length ? d : best,
  );

  let records: { record: Record<string, string | undefined>; info: { lines: number } }[];
  try {
    records = parse(body, {
      delimiter,
      columns: (names: string[]) => names.map(header),
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      info: true,
    });
  } catch (error) {
    if (error instanceof CsvError)
      return fail({
        code: 'unreadable',
        line: typeof error.lines === 'number' ? error.lines : undefined,
      });
    throw error;
  }

  const names = new Set(body.trim() ? parse(first, { delimiter, to: 1 })[0]?.map(header) : []);
  if (names.size === 0) return fail({ code: 'empty' });
  const missing = REQUIRED.filter((c) => !names.has(c));
  if (missing.length) return fail({ code: 'missingColumns', columns: missing });
  if (records.length === 0) return fail({ code: 'empty' });
  if (records.length > MAX_ROWS) return fail({ code: 'tooManyRows', max: MAX_ROWS });

  return {
    fileProblems: [],
    rows: records.map(({ record, info }) => ({
      line: info.lines,
      ...(Object.fromEntries(COLUMNS.map((c) => [c, record[c] ?? ''])) as Record<Column, string>),
    })),
  };
}
