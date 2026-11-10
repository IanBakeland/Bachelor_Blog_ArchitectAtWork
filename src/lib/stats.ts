// Live progress numbers for the homepage. Pure: computed from the stored docs, never hardcoded.
import type { Category } from '../config/categories';
import type { TaskStatus } from '../config/statuses';
import { weekStart } from './time/weeks';

export { weekStart };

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

export interface WeekPost {
  title: string;
  slug: string;
  category?: Category;
}

export interface WeekActivity {
  start: string; // Monday
  number: number; // 1-based since the first week shown
  minutes: number;
  posts: WeekPost[];
  /** Tasks with their due date in this week, by current status. */
  tasks: Record<TaskStatus, number>;
  current: boolean;
  future: boolean;
}

/** 1-based project week of `day`; week 1 is the week containing `start` (SITE.projectStart). */
export function projectWeek(day: string, start: string): number {
  const ms =
    Date.parse(`${weekStart(day)}T12:00:00Z`) - Date.parse(`${weekStart(start)}T12:00:00Z`);
  return Math.round(ms / (7 * 86_400_000)) + 1;
}

/**
 * One entry per week, including empty weeks: from the first activity (time, post or task due date)
 * up to the current week or the last task due date, whichever is later. Time entries and posts in
 * the future are ignored. `until` (e.g. the deadline) extends the range with upcoming empty weeks.
 * `start` (SITE.projectStart) fixes week 1 and also starts the range there; without it week 1 is
 * the first activity.
 */
export function weeklyActivity(input: {
  entryDays: { day: string; minutes: number }[];
  posts: (WeekPost & { day: string })[];
  taskDues: { day: string; status: TaskStatus }[];
  today: string;
  until?: string;
  start?: string;
}): WeekActivity[] {
  const entries = input.entryDays.filter((e) => e.day <= input.today);
  const posts = input.posts.filter((p) => p.day <= input.today);
  const days = [
    input.today,
    ...(input.start ? [input.start] : []),
    ...entries.map((e) => e.day),
    ...posts.map((p) => p.day),
    ...input.taskDues.map((t) => t.day),
  ];
  const first = weekStart(days.reduce((a, b) => (a < b ? a : b)));
  const weekOne = input.start ?? first;
  const thisWeek = weekStart(input.today);
  const lastDay = [...days, input.until ?? input.today].reduce((a, b) => (a > b ? a : b));
  const weeks: WeekActivity[] = [];
  for (
    let d = new Date(`${first}T12:00:00Z`);
    d.toISOString().slice(0, 10) <= weekStart(lastDay);
    d.setUTCDate(d.getUTCDate() + 7)
  ) {
    const start = d.toISOString().slice(0, 10);
    weeks.push({
      start,
      number: projectWeek(start, weekOne),
      minutes: 0,
      posts: [],
      tasks: { not_started: 0, in_progress: 0, done: 0 },
      current: start === thisWeek,
      future: start > thisWeek,
    });
  }
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  for (const e of entries) {
    const w = byStart.get(weekStart(e.day));
    if (w) w.minutes += e.minutes;
  }
  for (const { day, ...post } of posts) byStart.get(weekStart(day))?.posts.push(post);
  for (const t of input.taskDues) {
    const w = byStart.get(weekStart(t.day));
    if (w) w.tasks[t.status] += 1;
  }
  return weeks;
}
