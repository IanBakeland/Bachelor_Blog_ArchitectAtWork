// Calendar arithmetic on 'YYYY-MM-DD' strings (Brussels days). Noon UTC avoids DST edges.
const at = (day: string) => new Date(`${day}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = at(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** Every day from `from` to `to`, inclusive. Empty when from > to. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const d = at(day);
  return addDays(day, -((d.getUTCDay() + 6) % 7));
}

/** ISO-8601 week: weeks start on Monday, week 1 contains the year's first Thursday (so years can have week 53). */
export function isoWeek(day: string): { year: number; week: number; label: string } {
  const thursday = at(addDays(weekStart(day), 3));
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1, 12);
  const week = Math.floor((thursday.getTime() - jan1) / 86_400_000 / 7) + 1;
  return { year, week, label: `${year}-W${String(week).padStart(2, '0')}` };
}

/** 'YYYY-MM' */
export function monthKey(day: string): string {
  return day.slice(0, 7);
}

/** First and last day of the month containing `day`. */
export function monthRange(day: string): { from: string; to: string } {
  const [y, m] = day.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
  return {
    from: `${day.slice(0, 7)}-01`,
    to: `${day.slice(0, 7)}-${String(last).padStart(2, '0')}`,
  };
}
