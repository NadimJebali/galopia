import type { ChangeAction, ChangeSubject, Prisma } from '@galopia/db';

/** One change to an event, its competitions, entries or gate records, for its history. */
export type ChangeInput = {
  eventId: string;
  actorId: string;
  subject: ChangeSubject;
  subjectId: string;
  action: ChangeAction;
  /** The values before and after, as the API shows them; none before a creation. */
  before?: unknown;
  after?: unknown;
};

/** Dates as ISO strings, undefined dropped: what JSON keeps. */
const plain = (value: unknown) =>
  value == null ? undefined : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

/** Adds changes to the history, in the transaction that makes them where there is one. */
export function logChanges(db: Prisma.TransactionClient, changes: ChangeInput[]) {
  return db.change.createMany({
    data: changes.map(({ before, after, ...c }) => ({
      ...c,
      before: plain(before),
      after: plain(after),
    })),
  });
}
