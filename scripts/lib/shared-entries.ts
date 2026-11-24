// Finds old per-person time entries that are really one shared session (pure, unit-tested).
// Before 2026-11-24, "log for several people" wrote one entry per person. Those copies match on
// everything except the person. Only exact copies are merged; near matches are reported.

export interface MergeEntry {
  id: string;
  userIds: string[];
  date: string;
  durationMinutes: number;
  description: string;
  postId?: string;
  taskId?: string;
  category?: string;
  /** Milliseconds; the oldest entry of a group is kept. */
  createdAt: number;
}

export interface MergeGroup {
  keep: MergeEntry;
  remove: MergeEntry[];
  userIds: string[];
}

export interface SkippedGroup {
  date: string;
  description: string;
  ids: string[];
  reason: string;
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Same day + same description: candidates. Everything else must match too, or it is skipped. */
export function findSharedGroups(entries: MergeEntry[]): {
  groups: MergeGroup[];
  skipped: SkippedGroup[];
} {
  const byDayText = new Map<string, MergeEntry[]>();
  for (const e of entries) {
    if (!norm(e.description)) continue; // "no description" says nothing about working together
    const key = `${e.date}|${norm(e.description)}`;
    byDayText.set(key, [...(byDayText.get(key) ?? []), e]);
  }

  const groups: MergeGroup[] = [];
  const skipped: SkippedGroup[] = [];
  for (const candidates of byDayText.values()) {
    if (candidates.length < 2) continue;
    const exact = new Map<string, MergeEntry[]>();
    for (const e of candidates) {
      const key = [e.durationMinutes, e.postId ?? '', e.taskId ?? '', e.category ?? ''].join('|');
      exact.set(key, [...(exact.get(key) ?? []), e]);
    }
    const first = candidates[0];
    if (!first) continue;
    if (exact.size > 1)
      skipped.push({
        date: first.date,
        description: first.description,
        ids: candidates.map((e) => e.id),
        reason: 'different duration, post, task or category',
      });

    for (const list of exact.values()) {
      if (list.length < 2) continue;
      const people = list.flatMap((e) => e.userIds);
      if (new Set(people).size !== people.length) {
        skipped.push({
          date: first.date,
          description: first.description,
          ids: list.map((e) => e.id),
          reason: 'the same person appears more than once',
        });
        continue;
      }
      const [keep, ...remove] = [...list].sort(
        (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
      );
      if (keep) groups.push({ keep, remove, userIds: [keep, ...remove].flatMap((e) => e.userIds) });
    }
  }
  groups.sort((a, b) => a.keep.date.localeCompare(b.keep.date));
  skipped.sort((a, b) => a.date.localeCompare(b.date));
  return { groups, skipped };
}

/** Minutes per person (person-minutes), to prove a merge changes no totals. */
export function minutesPerPerson(entries: Pick<MergeEntry, 'userIds' | 'durationMinutes'>[]) {
  const out: Record<string, number> = {};
  for (const e of entries) for (const id of e.userIds) out[id] = (out[id] ?? 0) + e.durationMinutes;
  return out;
}

/** The entry list after applying the groups (what the database should look like). */
export function applyGroups(entries: MergeEntry[], groups: MergeGroup[]): MergeEntry[] {
  const removed = new Set(groups.flatMap((g) => g.remove.map((e) => e.id)));
  const merged = new Map(groups.map((g) => [g.keep.id, g.userIds]));
  return entries
    .filter((e) => !removed.has(e.id))
    .map((e) => ({ ...e, userIds: merged.get(e.id) ?? e.userIds }));
}
