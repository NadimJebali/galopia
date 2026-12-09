/**
 * Dates as Galopia shows them: Tunisia's time (UTC+1 all year, zone Africa/Tunis) and
 * Western digits (0–9) in every language, Arabic included.
 */
export const TIME_ZONE = 'Africa/Tunis';

/** Intl locale for a site language, forcing Latin digits ("-u-nu-latn"). */
const intlLocale = (locale: string) => `${locale}-u-nu-latn`;

export function formatDate(
  locale: string,
  date: Date | string,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, ...options }).format(
    new Date(date),
  );
}

/** The calendar day in Tunisia, as YYYY-MM-DD. */
export function tunisDay(date: Date | string = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(date));
}

/** A YYYY-MM-DD day shifted by a number of days. */
export function addDays(day: string, days: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whether a moment has passed: competitions that started are no longer "entered next". */
export const hasStarted = (instant: string) => Date.parse(instant) <= Date.now();
