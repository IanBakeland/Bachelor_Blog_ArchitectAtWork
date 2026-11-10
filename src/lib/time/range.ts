import { addDays, monthRange, weekStart } from './weeks';

export type RangeKind = 'week' | 'month' | 'all' | 'custom';

/** Concrete from/to (inclusive, 'YYYY-MM-DD') for a range choice. Empty = unbounded.
 * 'week' and 'month' are the ones containing `today` (pass another day to page through weeks). */
export function resolveRange(
  kind: RangeKind,
  today: string,
  from = '',
  to = '',
): { from: string; to: string } {
  if (kind === 'week') {
    const start = weekStart(today);
    return { from: start, to: addDays(start, 6) };
  }
  if (kind === 'month') return monthRange(today);
  if (kind === 'custom') return { from, to };
  return { from: '', to: '' };
}

/** Default (missing or unknown) is 'week'. */
export function parseRangeKind(value: string | null): RangeKind {
  return value === 'all' || value === 'month' || value === 'custom' ? value : 'week';
}
