// Pure duration helpers. Durations are stored as whole minutes (AGENTS.md §4).
export const MAX_MINUTES = 24 * 60;

export function toHoursMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Math.max(0, Math.round(totalMinutes));
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

export function fromHoursMinutes(hours: number, minutes: number): number {
  const h = Number.isFinite(hours) ? Math.max(0, Math.trunc(hours)) : 0;
  const m = Number.isFinite(minutes) ? Math.max(0, Math.trunc(minutes)) : 0;
  return h * 60 + m;
}

/** "2h 15m", "45m", "3h", "0m". */
export function formatDuration(totalMinutes: number): string {
  const { hours, minutes } = toHoursMinutes(totalMinutes);
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function isValidDuration(totalMinutes: number): boolean {
  return Number.isInteger(totalMinutes) && totalMinutes > 0 && totalMinutes <= MAX_MINUTES;
}

/**
 * Parses what people type: "2:30", "2h30", "2h 30m", "150m", "150" (minutes),
 * "1.5h", "1,5h", "1,5" (decimal hours when a separator is used), "45m", "2h".
 * Returns whole minutes, or null when it can't be read.
 */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  let m: RegExpExecArray | null;
  if ((m = /^(\d+):([0-5]?\d)$/.exec(s))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = /^(\d+)h(?:(\d+)m?)?$/.exec(s))) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  if ((m = /^(\d+)m(?:in)?$/.exec(s))) return Number(m[1]);
  if ((m = /^(\d+)[.,](\d+)h?$/.exec(s))) return Math.round(Number(`${m[1]}.${m[2]}`) * 60);
  if ((m = /^(\d+)$/.exec(s))) return Number(m[1]);
  return null;
}
