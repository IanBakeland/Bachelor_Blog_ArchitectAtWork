// Calendar days are 'YYYY-MM-DD' strings in Europe/Brussels (AGENTS.md §4).
export const TIME_ZONE = 'Europe/Brussels';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Date → 'YYYY-MM-DD' as seen in Brussels. */
export function toDay(date: Date): string {
  return dayFormat.format(date);
}

export function today(now: Date = new Date()): string {
  return toDay(now);
}

/** 'YYYY-MM-DD' → a Date at noon UTC, which is the same calendar day in Brussels (UTC+1/+2). */
export function dayToDate(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

/** "3 Nov 2026" */
export function formatDay(value: Date | string): string {
  const date = typeof value === 'string' ? dayToDate(value) : value;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** "2 Nov – 8 Nov 2026" for the week starting on `monday`. Built by hand: Intl formatRange spacing
 * differs between Node and browsers (hydration mismatch). */
export function formatWeekRange(monday: string): string {
  const sunday = new Date(`${monday}T12:00:00Z`);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  return `${formatDay(monday).replace(/ \d{4}$/, '')} – ${formatDay(sunday)}`;
}

/** "12:04" in Brussels time. */
export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
