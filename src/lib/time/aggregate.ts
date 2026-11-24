// Totals for the time tracking overview. Pure; everything is derived from timeEntries.
import type { Category } from '../../config/categories';
import { isoWeek, monthKey, weekStart } from './weeks';

export interface EntryLike {
  userId: string;
  date: string;
  durationMinutes: number;
  category?: Category;
  postId?: string;
  taskId?: string;
}

/**
 * One row per person: an entry for Ian and Luna counts for both of them. Run entries through this
 * before any total, so a 2h session together counts 4h of team time, exactly as two separate
 * entries (the old way of logging it) did.
 */
export function perPerson<T extends { userIds: string[] }>(
  entries: T[],
): (T & { userId: string })[] {
  return entries.flatMap((e) => e.userIds.map((userId) => ({ ...e, userId })));
}

/** Person-minutes of one entry (duration × people). */
export const personMinutes = (e: { durationMinutes: number; userIds: string[] }) =>
  e.durationMinutes * e.userIds.length;

export type CategoryKey = Category | 'uncategorised';

const sumBy = <K>(entries: EntryLike[], key: (e: EntryLike) => K): Map<K, number> => {
  const out = new Map<K, number>();
  for (const e of entries) out.set(key(e), (out.get(key(e)) ?? 0) + e.durationMinutes);
  return out;
};

export const totalMinutes = (entries: EntryLike[]) =>
  entries.reduce((s, e) => s + e.durationMinutes, 0);
export const groupByDay = (entries: EntryLike[]) => sumBy(entries, (e) => e.date);
/** Keyed by the Monday of the week. */
export const groupByWeek = (entries: EntryLike[]) => sumBy(entries, (e) => weekStart(e.date));
/** Keyed by ISO week label, e.g. "2026-W53". */
export const groupByIsoWeek = (entries: EntryLike[]) =>
  sumBy(entries, (e) => isoWeek(e.date).label);
export const groupByMonth = (entries: EntryLike[]) => sumBy(entries, (e) => monthKey(e.date));
export const totalsByUser = (entries: EntryLike[]) => sumBy(entries, (e) => e.userId);

/** Category of an entry: its own, else the linked post's, else the linked task's, else "uncategorised". */
export function entryCategory(
  e: EntryLike,
  postCategory: (id: string) => Category | undefined,
  taskCategory: (id: string) => Category | undefined,
): CategoryKey {
  return (
    e.category ??
    (e.postId ? postCategory(e.postId) : undefined) ??
    (e.taskId ? taskCategory(e.taskId) : undefined) ??
    'uncategorised'
  );
}

export function totalsByCategory(
  entries: EntryLike[],
  posts: { id: string; category?: Category }[],
  tasks: { id: string; category?: Category }[],
): Map<CategoryKey, number> {
  const postCat = new Map(posts.map((p) => [p.id, p.category]));
  const taskCat = new Map(tasks.map((t) => [t.id, t.category]));
  return sumBy(entries, (e) =>
    entryCategory(
      e,
      (id) => postCat.get(id),
      (id) => taskCat.get(id),
    ),
  );
}

/** Rows = days, columns = users: minutes per cell. */
export function dailyMatrix(entries: EntryLike[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const e of entries) {
    const row = out.get(e.date) ?? new Map<string, number>();
    row.set(e.userId, (row.get(e.userId) ?? 0) + e.durationMinutes);
    out.set(e.date, row);
  }
  return out;
}

export function inRange<T extends { date: string }>(entries: T[], from?: string, to?: string): T[] {
  return entries.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
}
