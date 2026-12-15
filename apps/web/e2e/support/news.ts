import { db } from './db';

/** A sample endurance entry, with its event, vet gate, horse and rider. */
export async function sampleEntry() {
  const { rows } = await db.query(`
    SELECT e.id AS "entryId", e."competitionId", ev.slug, g.id AS "gateId",
           h.name->>'en' AS horse, r.name->>'en' AS rider, h.name AS "horseName", r.name AS "riderName"
    FROM "Entry" e
    JOIN "Competition" c ON c.id = e."competitionId"
    JOIN "Event" ev ON ev.id = c."eventId"
    JOIN "Gate" g ON g."competitionId" = c.id AND g.kind = 'VET_GATE'
    JOIN "Horse" h ON h.id = e."horseId"
    JOIN "Rider" r ON r.id = e."riderId"
    WHERE c.discipline = 'ENDURANCE'
    ORDER BY e.id LIMIT 1`);
  return rows[0];
}

/** News for an account, as the API sends it, `minutesAgo` minutes old. */
export async function news(email: string, kind: string, minutesAgo: number, fields: object = {}) {
  const entry = await sampleEntry();
  const f = {
    entryId: entry.entryId,
    gateId: null,
    reason: null,
    position: null,
    placings: null,
    ...fields,
  };
  await db.query(
    `INSERT INTO "Notification" (id, "userId", kind, "competitionId", "entryId", "gateId", reason, position, placings, "createdAt")
     SELECT gen_random_uuid(), u.id, $2, $3, $4, $5, $6, $7, $8, now() - make_interval(mins => $9)
     FROM "User" u WHERE u.email = $1`,
    [
      email,
      kind,
      entry.competitionId,
      f.entryId,
      f.gateId,
      f.reason,
      f.position,
      f.placings && JSON.stringify(f.placings),
      minutesAgo,
    ],
  );
  return entry;
}
