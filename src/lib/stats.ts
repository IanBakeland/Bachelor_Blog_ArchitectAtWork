// Live progress numbers for the homepage. Pure: computed from the stored docs, never hardcoded.
import type { TaskStatus } from '../config/statuses';

export interface ProgressStats {
  totalMinutes: number;
  publishedPosts: number;
  tasksDone: number;
  tasksInProgress: number;
}

export function progressStats(input: {
  entries: { durationMinutes: number }[];
  posts: { status: 'draft' | 'published' }[];
  tasks: { status: TaskStatus }[];
}): ProgressStats {
  return {
    totalMinutes: input.entries.reduce((sum, e) => sum + e.durationMinutes, 0),
    publishedPosts: input.posts.filter((p) => p.status === 'published').length,
    tasksDone: input.tasks.filter((t) => t.status === 'done').length,
    tasksInProgress: input.tasks.filter((t) => t.status === 'in_progress').length,
  };
}

/** Monday of the week containing `day` ('YYYY-MM-DD'). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export interface WeekActivity {
  start: string; // Monday
  number: number; // 1-based since the first activity
  minutes: number;
  posts: number;
  current: boolean;
}

/**
 * One entry per week from the first recorded activity up to the current week,
 * including empty weeks. Empty input → just the current week.
 */
export function weeklyActivity(input: {
  entryDays: { day: string; minutes: number }[];
  postDays: string[];
  today: string;
}): WeekActivity[] {
  const days = [...input.entryDays.map((e) => e.day), ...input.postDays].filter(
    (d) => d <= input.today,
  );
  const first = weekStart(days.length ? days.reduce((a, b) => (a < b ? a : b)) : input.today);
  const last = weekStart(input.today);
  const weeks: WeekActivity[] = [];
  for (
    let d = new Date(`${first}T12:00:00Z`), n = 1;
    d.toISOString().slice(0, 10) <= last;
    d.setUTCDate(d.getUTCDate() + 7), n++
  ) {
    const start = d.toISOString().slice(0, 10);
    weeks.push({ start, number: n, minutes: 0, posts: 0, current: start === last });
  }
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  for (const e of input.entryDays) {
    const w = byStart.get(weekStart(e.day));
    if (w) w.minutes += e.minutes;
  }
  for (const day of input.postDays) {
    const w = byStart.get(weekStart(day));
    if (w) w.posts += 1;
  }
  return weeks;
}
