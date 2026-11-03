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
