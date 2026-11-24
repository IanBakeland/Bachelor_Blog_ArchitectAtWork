import { actions } from 'astro:actions';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type Category } from '../../config/categories';
import { TASK_STATUSES, type TaskStatus } from '../../config/statuses';
import { on } from '../../lib/client/events';
import {
  filterTasks,
  inWeek,
  planningToParams,
  type PlanningView,
  type TaskDTO,
  type TaskFilters,
} from '../../lib/planning/tasks';
import { personMinutes } from '../../lib/time/aggregate';
import { weekStart } from '../../lib/time/weeks';
import { Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { toast } from '../ui/Toast';
import { WeekNav } from '../ui/WeekNav';
import { Board } from './Board';
import { TaskCalendar } from './TaskCalendar';
import { TaskDialog } from './TaskDialog';
import { TaskList } from './TaskList';
import type { Person, PostOption, TagOption, TaskEntry } from './types';
import './planning.css';

interface Props {
  tasks: TaskDTO[];
  people: Person[];
  tags: TagOption[];
  posts: PostOption[];
  minutesByTask: Record<string, number>;
  entriesByTask: Record<string, TaskEntry[]>;
  me: string | null;
  today: string;
  initial: { view: PlanningView; week: string; filters: TaskFilters };
}

export default function PlanningApp({
  tasks: initialTasks,
  people,
  tags: initialTags,
  posts,
  minutesByTask: initialMinutes,
  entriesByTask: initialEntries,
  me,
  today,
  initial,
}: Props) {
  const isEditor = me !== null;
  const [tasks, setTasks] = useState(initialTasks);
  const [tags, setTags] = useState(initialTags);
  const [minutes, setMinutes] = useState(new Map(Object.entries(initialMinutes)));
  const [taskEntries, setTaskEntries] = useState(initialEntries);
  const [view, setView] = useState<PlanningView>(initial.view);
  const [filters, setFilters] = useState<TaskFilters>(initial.filters);
  // Planning week: a Monday, or 'all'. Defaults to the current week.
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState(
    initial.week === 'all'
      ? 'all'
      : /^\d{4}-\d{2}-\d{2}$/.test(initial.week)
        ? weekStart(initial.week)
        : thisWeek,
  );
  const allWeeks = week === 'all' || view === 'calendar';
  const planWeek = week === 'all' ? thisWeek : week;
  const [dialog, setDialog] = useState<{ task: TaskDTO | null; status: TaskStatus } | null>(null);
  const update = (patch: Partial<TaskFilters>) => setFilters((f) => ({ ...f, ...patch }));

  useEffect(() => {
    const qs = planningToParams(view, filters, week === thisWeek ? '' : week).toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [view, filters, week, thisWeek]);

  // Time logged on a task (from the dialog) updates its total and entry list without reload.
  useEffect(
    () =>
      on('app:time-saved', ({ entry, created }) => {
        if (!created || !entry.taskId) return;
        const taskId = entry.taskId;
        setMinutes((m) => new Map(m).set(taskId, (m.get(taskId) ?? 0) + personMinutes(entry)));
        setTaskEntries((all) => ({ ...all, [taskId]: [entry, ...(all[taskId] ?? [])] }));
      }),
    [],
  );

  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const postsById = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);
  const resolved = {
    ...filters,
    assignees: filters.assignees.map((a) => (a === 'me' && me ? me : a)),
  };
  const weekTasks = allWeeks ? tasks : tasks.filter((t) => inWeek(t, week, thisWeek));
  const visible = filterTasks(weekTasks, resolved);
  const mine = filters.assignees.includes('me');
  const activeCount =
    filters.categories.length +
    filters.tags.length +
    filters.assignees.length +
    filters.statuses.length +
    (filters.q ? 1 : 0);

  function saved(task: TaskDTO) {
    setTasks((list) => [...list.filter((t) => t.id !== task.id), task]);
    setDialog(null);
  }

  async function move(id: string, status: TaskStatus, order: number) {
    const before = tasks;
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, status, order } : t))); // optimistic
    const { error } = await actions.tasks.move({ id, status, order });
    if (error) {
      setTasks(before); // rollback
      toast(`Could not move the task: ${error.message}`, 'error');
    }
  }

  async function quickAdd(status: TaskStatus, title: string) {
    const { data, error } = await actions.tasks.create({
      title,
      status,
      description: '',
      assigneeIds: me ? [me] : [],
      tagIds: [],
      week: planWeek,
    });
    if (error) return void toast(error.message, 'error');
    setTasks((list) => [...list, data]);
  }

  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  return (
    <div className="planning">
      <div className="planning__bar">
        <SegmentedControl
          label="View"
          value={view}
          onChange={(v) => setView(v as PlanningView)}
          items={[
            { value: 'board', label: 'Board' },
            { value: 'list', label: 'List' },
            { value: 'calendar', label: 'Calendar' },
          ]}
        />
        <label className="planning__search">
          <span className="visually-hidden">Search tasks</span>
          <Input
            type="search"
            placeholder="Search tasks…"
            value={filters.q}
            onChange={(e) => update({ q: e.currentTarget.value })}
          />
        </label>
        {isEditor && (
          <Button
            variant="primary"
            onClick={() => setDialog({ task: null, status: 'not_started' })}
          >
            <Icon name="plus" /> New task
          </Button>
        )}
      </div>

      <div className="planning__filters" role="group" aria-label="Filters">
        {view !== 'calendar' && (
          <button
            type="button"
            className="chip-toggle"
            aria-pressed={week === 'all'}
            onClick={() => setWeek(week === 'all' ? thisWeek : 'all')}
          >
            All weeks
          </button>
        )}
        {isEditor && (
          <button
            type="button"
            className="chip-toggle"
            aria-pressed={mine}
            onClick={() =>
              update({
                assignees: mine
                  ? filters.assignees.filter((a) => a !== 'me')
                  : [...filters.assignees, 'me'],
              })
            }
          >
            My tasks
          </button>
        )}
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip-toggle chip-toggle--${c.id}`}
            aria-pressed={filters.categories.includes(c.id)}
            onClick={() => update({ categories: toggle(filters.categories, c.id as Category) })}
          >
            {c.label}
          </button>
        ))}
        {TASK_STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip-toggle"
            aria-pressed={filters.statuses.includes(s.id)}
            onClick={() => update({ statuses: toggle(filters.statuses, s.id) })}
          >
            {s.label}
          </button>
        ))}
        <select
          className="input planning__select"
          aria-label="Assignee"
          value=""
          onChange={(e) =>
            e.currentTarget.value &&
            update({ assignees: toggle(filters.assignees, e.currentTarget.value) })
          }
        >
          <option value="">Assignee…</option>
          {people
            .filter((p) => p.active)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {filters.assignees.includes(p.id) ? '✓ ' : ''}
                {p.name}
              </option>
            ))}
        </select>
        <div className="planning__tags">
          <Combobox
            label="Tags"
            options={tags.map((t) => ({ id: t.id, label: t.name, color: t.color }))}
            value={filters.tags}
            onChange={(ids) => update({ tags: ids })}
            placeholder="Any tag"
          />
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            className="link-button"
            onClick={() =>
              setFilters({ q: '', categories: [], tags: [], assignees: [], statuses: [] })
            }
          >
            Clear filters ({visible.length} of {weekTasks.length})
          </button>
        )}
      </div>

      {!allWeeks && <WeekNav week={week} thisWeek={thisWeek} onChange={setWeek} />}

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          action={
            isEditor ? (
              <Button
                variant="primary"
                onClick={() => setDialog({ task: null, status: 'not_started' })}
              >
                Create the first task
              </Button>
            ) : undefined
          }
        >
          The team's planning shows up here.
        </EmptyState>
      ) : view === 'board' ? (
        <Board
          tasks={visible}
          people={peopleById}
          tags={tagsById}
          posts={postsById}
          minutesByTask={minutes}
          today={today}
          week={allWeeks ? undefined : week}
          isEditor={isEditor}
          onOpen={(t) => setDialog({ task: t, status: t.status })}
          onMove={move}
          onQuickAdd={quickAdd}
        />
      ) : view === 'list' ? (
        <TaskList
          tasks={visible}
          people={peopleById}
          tags={tagsById}
          today={today}
          isEditor={isEditor}
          onOpen={(t) => setDialog({ task: t, status: t.status })}
          onStatus={(t, s) =>
            void move(
              t.id,
              s,
              t.status === s
                ? t.order
                : Math.max(0, ...tasks.filter((x) => x.status === s).map((x) => x.order)) + 1,
            )
          }
        />
      ) : (
        <TaskCalendar
          tasks={visible}
          today={today}
          isEditor={isEditor}
          onOpen={(t) => setDialog({ task: t, status: t.status })}
        />
      )}

      {isEditor && (
        <TaskDialog
          me={me ?? ''}
          open={dialog !== null}
          task={dialog?.task ?? null}
          defaultStatus={dialog?.status ?? 'not_started'}
          defaultWeek={planWeek}
          people={people}
          tags={tags}
          posts={posts}
          minutesLogged={dialog?.task ? (minutes.get(dialog.task.id) ?? 0) : 0}
          entries={dialog?.task ? (taskEntries[dialog.task.id] ?? []) : []}
          onClose={() => setDialog(null)}
          onSaved={saved}
          onDeleted={(id) => {
            setTasks((list) => list.filter((t) => t.id !== id));
            setDialog(null);
          }}
          onTagCreated={(tag) =>
            setTags((list) => (list.some((t) => t.id === tag.id) ? list : [...list, tag]))
          }
        />
      )}
    </div>
  );
}
