import { describe, expect, it } from 'vitest';
import {
  EMPTY_TASK_FILTERS,
  filterTasks,
  inWeek,
  isOverdue,
  orderBetween,
  planningFromParams,
  planningToParams,
  sortTasks,
  type TaskDTO,
} from '../../src/lib/planning/tasks';

const t = (over: Partial<TaskDTO>): TaskDTO => ({
  id: over.title ?? 'x',
  title: 'x',
  description: '',
  status: 'not_started',
  assigneeIds: [],
  tagIds: [],
  order: 1,
  ...over,
});
const tasks = [
  t({
    title: 'Desk research',
    category: 'ux',
    tagIds: ['research'],
    assigneeIds: ['luna'],
    status: 'in_progress',
    dueDate: '2026-11-01',
  }),
  t({
    title: 'Pitch video',
    category: 'design',
    tagIds: ['pitch'],
    assigneeIds: ['indi', 'ian'],
    status: 'not_started',
    dueDate: '2026-11-10',
  }),
  t({
    title: 'Hand tracking prototype',
    category: 'development',
    tagIds: ['pitch', 'research'],
    assigneeIds: ['ian'],
    status: 'done',
    description: 'MediaPipe pinch',
  }),
  t({ title: 'Email coach', tagIds: [], assigneeIds: [], status: 'not_started' }),
];
const run = (f: Partial<typeof EMPTY_TASK_FILTERS>) =>
  filterTasks(tasks, { ...EMPTY_TASK_FILTERS, ...f }).map((x) => x.title);

describe('filterTasks', () => {
  it('no filters returns everything', () => expect(run({})).toHaveLength(4));
  it('category, tag, assignee, status and search', () => {
    expect(run({ categories: ['ux', 'design'] })).toEqual(['Desk research', 'Pitch video']);
    expect(run({ tags: ['pitch'] })).toEqual(['Pitch video', 'Hand tracking prototype']);
    expect(run({ assignees: ['ian'] })).toEqual(['Pitch video', 'Hand tracking prototype']);
    expect(run({ statuses: ['not_started'] })).toEqual(['Pitch video', 'Email coach']);
    expect(run({ q: 'pinch' })).toEqual(['Hand tracking prototype']);
    expect(run({ q: 'EMAIL coach' })).toEqual(['Email coach']);
  });
  it('groups combine with AND', () => {
    expect(run({ tags: ['research'], assignees: ['ian'] })).toEqual(['Hand tracking prototype']);
    expect(run({ categories: ['ux'], statuses: ['done'] })).toEqual([]);
  });
});

describe('orderBetween', () => {
  it('places cards between, before, after or alone', () => {
    expect(orderBetween()).toBe(1);
    expect(orderBetween(undefined, 5)).toBe(4);
    expect(orderBetween(5)).toBe(6);
    expect(orderBetween(1, 2)).toBe(1.5);
    const x = orderBetween(1, 1.5);
    expect(x > 1 && x < 1.5).toBe(true);
  });
});

describe('isOverdue / sortTasks', () => {
  it('is overdue only when the due date passed and the task is not done', () => {
    expect(isOverdue({ dueDate: '2026-11-01', status: 'in_progress' }, '2026-11-04')).toBe(true);
    expect(isOverdue({ dueDate: '2026-11-04', status: 'in_progress' }, '2026-11-04')).toBe(false);
    expect(isOverdue({ dueDate: '2026-11-01', status: 'done' }, '2026-11-04')).toBe(false);
    expect(isOverdue({ status: 'not_started' }, '2026-11-04')).toBe(false);
  });
  it('sorts by title, status and due date (undated last)', () => {
    expect(sortTasks(tasks, 'title', 1).map((x) => x.title)).toEqual([
      'Desk research',
      'Email coach',
      'Hand tracking prototype',
      'Pitch video',
    ]);
    expect(sortTasks(tasks, 'status', -1)[0]?.title).toBe('Hand tracking prototype');
    expect(sortTasks(tasks, 'dueDate', 1).map((x) => x.title)).toEqual([
      'Desk research',
      'Pitch video',
      'Email coach',
      'Hand tracking prototype',
    ]);
    expect(
      sortTasks(tasks, 'dueDate', -1)
        .map((x) => x.title)
        .slice(0, 2),
    ).toEqual(['Pitch video', 'Desk research']);
  });
});

describe('planning URL params', () => {
  it('round-trips view and filters, ignoring junk', () => {
    const filters = {
      q: 'pitch',
      categories: ['ux' as const],
      tags: ['a'],
      assignees: ['me'],
      statuses: ['done' as const],
    };
    const p = planningToParams('list', filters, '2026-11-02');
    expect(
      planningFromParams(
        p,
        ['ux', 'design', 'development'],
        ['not_started', 'in_progress', 'done'],
      ),
    ).toEqual({ view: 'list', week: '2026-11-02', filters });
    expect(planningToParams('board', EMPTY_TASK_FILTERS).toString()).toBe('');
    expect(
      planningFromParams(new URLSearchParams('view=gantt&cat=x&status=blocked'), ['ux'], ['done']),
    ).toEqual({ view: 'board', week: '', filters: EMPTY_TASK_FILTERS });
  });
});

describe('inWeek', () => {
  const now = '2026-11-09';
  const titles = (week: string) =>
    [
      t({ title: 'planned now', week: now }),
      t({ title: 'open from last week', week: '2026-11-02', status: 'in_progress' }),
      t({ title: 'done last week', week: '2026-11-02', status: 'done' }),
      t({ title: 'due next week', dueDate: '2026-11-18' }),
      t({ title: 'no week', status: 'not_started' }),
      t({ title: 'no week, done', status: 'done' }),
    ]
      .filter((x) => inWeek(x, week, now))
      .map((x) => x.title);

  it('the current week carries over unfinished earlier and unplanned tasks', () => {
    expect(titles(now)).toEqual(['planned now', 'open from last week', 'no week']);
  });
  it('past weeks keep their own plan; future weeks use the due date as fallback', () => {
    expect(titles('2026-11-02')).toEqual(['open from last week', 'done last week']);
    expect(titles('2026-11-16')).toEqual(['due next week']);
  });
});
