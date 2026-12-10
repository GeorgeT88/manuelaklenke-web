/**
 * Date helpers for splitting events into "upcoming" and "past".
 *
 * `start_date` / `end_date` are stored in Supabase as text in ISO format ("YYYY-MM-DD").
 * Comparing ISO day strings lexicographically gives the same result as comparing dates.
 */

interface DatedEvent {
  start_date: string | null;
  end_date: string | null;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/** The "YYYY-MM-DD" part of an ISO date string, or null if the value is empty or not ISO. */
function isoDay(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && ISO_DAY.test(trimmed) ? trimmed.slice(0, 10) : null;
}

/** Today in the visitor's local time zone, as "YYYY-MM-DD". */
export function localIsoToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * An event is upcoming until its last day is over: it stays upcoming on the day itself
 * and, for multi-day events, until the end date has passed.
 * Events without a valid ISO date count as past, so they stay visible in the archive.
 */
export function isUpcomingEvent(event: DatedEvent, today: string = localIsoToday()): boolean {
  return [event.start_date, event.end_date].some((value) => {
    const day = isoDay(value);
    return day !== null && day >= today;
  });
}

/**
 * Splits events into upcoming (soonest first; same-day events keep their `order_index` order)
 * and past (in the order they were given, i.e. the admin's `order_index`).
 */
export function splitEventsByDate<T extends DatedEvent & { order_index: number }>(
  events: T[],
  today: string = localIsoToday(),
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const event of events) {
    (isUpcomingEvent(event, today) ? upcoming : past).push(event);
  }

  const firstDay = (event: T) => isoDay(event.start_date) ?? isoDay(event.end_date) ?? '';
  upcoming.sort((a, b) => firstDay(a).localeCompare(firstDay(b)) || a.order_index - b.order_index);

  return { upcoming, past };
}
