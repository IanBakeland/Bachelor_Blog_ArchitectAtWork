// Planning logic: pure, shared by the board/list/calendar island and unit tests.
import type { Category } from '../../config/categories';
import type { TaskStatus } from '../../config/statuses';
import { weekStart } from '../time/weeks';

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeIds: string[];
  category?: Category;
  tagIds: string[];
  dueDate?: string;
  startDate?: string;
  relatedPostId?: string;
  estimatedMinutes?: number;
  /** Planning week: the Monday ('YYYY-MM-DD') of the week the task is planned in. */
  week?: string;
  order: number;
}

export interface TaskFilters {
  q: string;
  categories: Category[];
  tags: string[];
  /** uids; the special value "me" is resolved by the caller. */
  assignees: string[];
  statuses: TaskStatus[];
}

export const EMPTY_TASK_FILTERS: TaskFilters = {
  q: '',
  categories: [],
  tags: [],
  assignees: [],
  statuses: [],
};

/** Each filter group narrows (AND); values inside a group widen (OR). */
export function filterTasks(tasks: TaskDTO[], f: TaskFilters): TaskDTO[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter(
    (t) =>
      (!f.categories.length || (t.category !== undefined && f.categories.includes(t.category))) &&
      (!f.tags.length || f.tags.some((tag) => t.tagIds.includes(tag))) &&
      (!f.assignees.length || f.assignees.some((a) => t.assigneeIds.includes(a))) &&
      (!f.statuses.length || f.statuses.includes(t.status)) &&
      (!words.length ||
        words.every((w) => `${t.title} ${t.description}`.toLowerCase().includes(w))),
  );
}

/** The week a task is planned in: its own week, else the week of its due date. */
export function taskWeek(t: Pick<TaskDTO, 'week' | 'dueDate'>): string | undefined {
  return t.week ?? (t.dueDate ? weekStart(t.dueDate) : undefined);
}

/**
 * Tasks on the plan of `week`. The current week also carries over every unfinished task from
 * earlier weeks (or without a week), so nothing open gets lost when a new week starts.
 */
export function inWeek(t: TaskDTO, week: string, thisWeek: string): boolean {
  const w = taskWeek(t);
  if (w === week) return true;
  return week === thisWeek && t.status !== 'done' && (w === undefined || w < thisWeek);
}

/** Fractional ordering: a value strictly between the neighbours, so other cards never need renumbering. */
export function orderBetween(before?: number, after?: number): number {
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return (after as number) - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

/** Column order for the board. */
export function byOrder(a: TaskDTO, b: TaskDTO): number {
  return a.order - b.order || a.title.localeCompare(b.title);
}

export function isOverdue(t: Pick<TaskDTO, 'dueDate' | 'status'>, today: string): boolean {
  return Boolean(t.dueDate && t.dueDate < today && t.status !== 'done');
}

export type TaskSortKey = 'title' | 'status' | 'dueDate';
const STATUS_RANK: Record<TaskStatus, number> = { not_started: 0, in_progress: 1, done: 2 };

/** List view sort. Tasks without a due date go last in both directions. */
export function sortTasks(tasks: TaskDTO[], key: TaskSortKey, dir: 1 | -1): TaskDTO[] {
  return [...tasks].sort((a, b) => {
    if (key === 'dueDate') {
      if (!a.dueDate || !b.dueDate)
        return (a.dueDate ? -1 : 0) + (b.dueDate ? 1 : 0) || a.title.localeCompare(b.title);
      return a.dueDate.localeCompare(b.dueDate) * dir || a.title.localeCompare(b.title);
    }
    const cmp =
      key === 'status'
        ? STATUS_RANK[a.status] - STATUS_RANK[b.status]
        : a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
    return cmp * dir || a.title.localeCompare(b.title);
  });
}

// ---------- URL params ----------
const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
export type PlanningView = 'board' | 'list' | 'calendar';

export function planningFromParams(
  p: URLSearchParams,
  categories: readonly string[],
  statuses: readonly string[],
): { view: PlanningView; week: string; filters: TaskFilters } {
  const view = p.get('view');
  return {
    view: view === 'list' || view === 'calendar' ? view : 'board',
    week: p.get('week') ?? '',
    filters: {
      q: p.get('q') ?? '',
      categories: list(p.get('cat')).filter((c) => categories.includes(c)) as Category[],
      tags: list(p.get('tag')),
      assignees: list(p.get('who')),
      statuses: list(p.get('status')).filter((s) => statuses.includes(s)) as TaskStatus[],
    },
  };
}

/** `week` is a Monday, 'all', or '' for the current week. */
export function planningToParams(view: PlanningView, f: TaskFilters, week = ''): URLSearchParams {
  const p = new URLSearchParams();
  if (view !== 'board') p.set('view', view);
  if (week) p.set('week', week);
  if (f.q) p.set('q', f.q);
  if (f.categories.length) p.set('cat', f.categories.join(','));
  if (f.tags.length) p.set('tag', f.tags.join(','));
  if (f.assignees.length) p.set('who', f.assignees.join(','));
  if (f.statuses.length) p.set('status', f.statuses.join(','));
  return p;
}
