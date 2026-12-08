// Tunisia is UTC+1 all year (no daylight saving since 2009). Days and times the app shows or
// takes from people are Tunisian; the database stores instants.

const HOUR = 60 * 60 * 1000;

/** Start of a calendar day (YYYY-MM-DD) in Tunisia. */
export const tunisDay = (date: string) => new Date(`${date}T00:00:00+01:00`);
export const nextTunisDay = (date: string) => new Date(tunisDay(date).getTime() + 24 * HOUR);
/** A local date and time (YYYY-MM-DDTHH:mm) in Tunisia, as an instant. */
export const tunisTime = (local: string) => new Date(`${local}:00+01:00`);
/** An instant as Tunisia's local date and time (YYYY-MM-DDTHH:mm). */
export const toTunisLocal = (instant: Date) =>
  new Date(instant.getTime() + HOUR).toISOString().slice(0, 16);
/** An instant as Tunisia's date (YYYY-MM-DD). */
export const toTunisDate = (instant: Date) => toTunisLocal(instant).slice(0, 10);
