import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The seeded sample riders and horses, whose ids are fixed. */
const people = JSON.parse(
  readFileSync(join(__dirname, '../../../../packages/db/prisma/sample-entries.json'), 'utf8'),
) as { riders: { key: string; id: string }[]; horses: { key: string; id: string }[] };

export const sampleHorse = (key: string) => people.horses.find((h) => h.key === key)!.id;
export const sampleRider = (key: string) => people.riders.find((r) => r.key === key)!.id;
