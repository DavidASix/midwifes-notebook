/** Formats an ISO timestamp as a medium date and short time in the device locale and time zone. */
export function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

/** Converts a Date to an ISO calendar date without applying a UTC timezone shift. */
export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Parses an ISO calendar date into local midday to avoid daylight-saving boundary shifts. */
export function fromIsoDate(value: string): Date {
  return new Date(value + "T12:00:00");
}

const millisecondsPerDay = 86_400_000;

/** Represents an ISO calendar date as a whole day for arithmetic independent of local clock changes. */
export function calendarDayNumber(value: string): number {
  return Date.parse(value + "T00:00:00Z") / millisecondsPerDay;
}

/** Converts a whole calendar day back to a date supported by the four-digit ISO date fields. */
export function isoDateFromDay(day: number): string | undefined {
  const date = new Date(day * millisecondsPerDay);
  const year = date.getUTCFullYear();
  if (!(year >= 1 && year <= 9999)) return undefined;
  return date.toISOString().slice(0, 10);
}
