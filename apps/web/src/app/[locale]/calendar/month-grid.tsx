import type { ApiEvent } from '@/lib/api/client';
import { DISCIPLINE_COLOUR } from '@/components/event-labels';
import { formatDate, tunisDay } from '@/lib/dates';
import { cn } from '@/lib/utils';

/**
 * One month as a Monday-first grid, with a diamond for each event on its day.
 * It repeats the list below it, so it is hidden from screen readers; hovering a day names its events.
 */
export function MonthGrid({
  month,
  events,
  today,
  locale,
}: {
  month: string; // YYYY-MM
  events: ApiEvent[];
  today: string; // YYYY-MM-DD
  locale: string;
}) {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const leadingBlanks = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  // 7 Dec 2026 is a Monday: its week gives the narrow weekday names, Monday first.
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    formatDate(locale, `2026-12-${String(7 + i).padStart(2, '0')}T12:00:00Z`, {
      weekday: 'narrow',
    }),
  );

  return (
    <div aria-hidden="true" className="grid grid-cols-7 gap-1 border-b px-[18px] py-3.5">
      {weekdays.map((w, i) => (
        <span key={i} className="text-center text-[11.5px] font-semibold text-muted-foreground">
          {w}
        </span>
      ))}
      {Array.from({ length: leadingBlanks }, (_, i) => (
        <span key={`blank-${i}`} />
      ))}
      {Array.from({ length: daysInMonth }, (_, i) => {
        const day = `${month}-${String(i + 1).padStart(2, '0')}`;
        const onDay = events.filter((e) => tunisDay(e.startsAt) === day);
        return (
          <span
            key={day}
            data-day={day}
            title={
              onDay.length
                ? onDay.map((e) => e.name[locale as keyof ApiEvent['name']]).join(', ')
                : undefined
            }
            className={cn(
              'relative grid h-9 place-items-center rounded-[5px] font-heading text-[15px] font-semibold text-muted-foreground',
              onDay.length > 0 && 'bg-secondary text-foreground',
              day === today && 'shadow-[inset_0_0_0_2px_var(--live)]',
            )}
          >
            {i + 1}
            {onDay.length > 0 && (
              <span className="absolute bottom-[3px] flex gap-[3px]">
                {onDay.map((e) => (
                  <i
                    key={e.id}
                    className={cn('size-[5px] rotate-45', DISCIPLINE_COLOUR[e.discipline])}
                  />
                ))}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
