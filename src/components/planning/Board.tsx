import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, type ReactNode } from 'react';
import { TASK_STATUSES, type TaskStatus } from '../../config/statuses';
import { byOrder, orderBetween, type TaskDTO } from '../../lib/planning/tasks';
import { StatusBadge } from '../ui/Badges';
import { TaskCard } from './TaskCard';
import type { Person, PostOption, TagOption } from './types';

type Columns = Record<TaskStatus, string[]>;

interface Props {
  tasks: TaskDTO[];
  people: Map<string, Person>;
  tags: Map<string, TagOption>;
  posts: Map<string, PostOption>;
  minutesByTask: Map<string, number>;
  today: string;
  /** Monday of the shown planning week; marks carried-over cards. */
  week?: string;
  isEditor: boolean;
  onOpen: (task: TaskDTO) => void;
  onMove: (id: string, status: TaskStatus, order: number) => void;
  onQuickAdd: (status: TaskStatus, title: string) => Promise<void>;
}

const STATUS_IDS = TASK_STATUSES.map((s) => s.id);
const columnsOf = (tasks: TaskDTO[]): Columns =>
  Object.fromEntries(
    STATUS_IDS.map((s) => [
      s,
      tasks
        .filter((t) => t.status === s)
        .sort(byOrder)
        .map((t) => t.id),
    ]),
  ) as Columns;

export function Board({
  tasks,
  people,
  tags,
  posts,
  minutesByTask,
  today,
  week,
  isEditor,
  onOpen,
  onMove,
  onQuickAdd,
}: Props) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const [drag, setDrag] = useState<{ id: string; columns: Columns } | null>(null);
  const columns = drag?.columns ?? columnsOf(tasks);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );
  const columnOf = (cols: Columns, id: string): TaskStatus | undefined =>
    (STATUS_IDS as string[]).includes(id)
      ? (id as TaskStatus)
      : STATUS_IDS.find((s) => cols[s].includes(id));

  function onDragStart(e: DragStartEvent) {
    setDrag({ id: String(e.active.id), columns: columnsOf(tasks) });
  }

  function onDragOver(e: DragOverEvent) {
    if (!drag || !e.over) return;
    const from = columnOf(drag.columns, String(e.active.id));
    const to = columnOf(drag.columns, String(e.over.id));
    if (!from || !to || from === to) return;
    const overIndex = drag.columns[to].indexOf(String(e.over.id));
    const next = { ...drag.columns, [from]: drag.columns[from].filter((id) => id !== e.active.id) };
    const target = [...drag.columns[to]];
    target.splice(overIndex < 0 ? target.length : overIndex, 0, String(e.active.id));
    next[to] = target;
    setDrag({ ...drag, columns: next });
  }

  function onDragEnd(e: DragEndEvent) {
    const current = drag;
    setDrag(null);
    if (!current || !e.over) return;
    const id = String(e.active.id);
    const status = columnOf(current.columns, id);
    if (!status) return;
    const list = [...current.columns[status]];
    const overIndex = list.indexOf(String(e.over.id));
    const fromIndex = list.indexOf(id);
    if (overIndex >= 0 && overIndex !== fromIndex) {
      list.splice(fromIndex, 1);
      list.splice(overIndex, 0, id);
    }
    const i = list.indexOf(id);
    const before = list[i - 1] ? byId.get(list[i - 1] as string)?.order : undefined;
    const after = list[i + 1] ? byId.get(list[i + 1] as string)?.order : undefined;
    const task = byId.get(id);
    if (!task) return;
    // Dropped back on the same spot: nothing to save.
    if (task.status === status && columnsOf(tasks)[status].indexOf(id) === i) return;
    onMove(id, status, orderBetween(before, after));
  }

  // Screen reader announcements use names, not ids.
  const titleOf = (id: string | number) => byId.get(String(id))?.title ?? 'task';
  const statusLabel = (status?: TaskStatus) =>
    TASK_STATUSES.find((s) => s.id === status)?.label ?? 'a column';
  const placeOf = (id: string | number) =>
    statusLabel(columnOf(drag?.columns ?? columns, String(id)));

  const card = (task: TaskDTO) => (
    <TaskCard
      task={task}
      people={people}
      tags={tags}
      posts={posts}
      minutes={minutesByTask.get(task.id) ?? 0}
      today={today}
      week={week}
      onOpen={isEditor ? () => onOpen(task) : undefined}
    />
  );

  const board = (
    <div className="board">
      {TASK_STATUSES.map((s) => (
        <Column
          key={s.id}
          status={s.id}
          count={columns[s.id].length}
          isEditor={isEditor}
          onQuickAdd={onQuickAdd}
        >
          <SortableContext items={columns[s.id]} strategy={verticalListSortingStrategy}>
            {columns[s.id].map((id) => {
              const task = byId.get(id);
              if (!task) return null;
              return isEditor ? (
                <SortableCard key={id} id={id} label={task.title}>
                  {(p) => (
                    <TaskCard
                      {...p}
                      task={task}
                      people={people}
                      tags={tags}
                      posts={posts}
                      minutes={minutesByTask.get(id) ?? 0}
                      today={today}
                      week={week}
                      onOpen={() => onOpen(task)}
                    />
                  )}
                </SortableCard>
              ) : (
                <div key={id}>{card(task)}</div>
              );
            })}
          </SortableContext>
        </Column>
      ))}
    </div>
  );

  if (!isEditor) return board;
  const active = drag ? byId.get(drag.id) : undefined;
  return (
    <DndContext
      id="planning-board" // stable id: avoids an SSR/client hydration mismatch
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'To move a task, press Space. Use the arrow keys to move it between and within columns, Space to drop, Escape to cancel.',
        },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over
              ? `${titleOf(active.id)} is over ${placeOf(over.id)}.`
              : `${titleOf(active.id)} is no longer over a column.`,
          onDragEnd: ({ active, over }) =>
            over
              ? `Moved ${titleOf(active.id)} to ${placeOf(over.id)}.`
              : `${titleOf(active.id)} was dropped outside the board.`,
          onDragCancel: ({ active }) => `Moving ${titleOf(active.id)} was cancelled.`,
        },
      }}
    >
      {board}
      <DragOverlay>
        {active ? <div className="task-card-overlay">{card(active)}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}

function SortableCard({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: (
    p: Pick<Parameters<typeof TaskCard>[0], 'dragProps' | 'style' | 'innerRef' | 'dragging'>,
  ) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return children({
    innerRef: setNodeRef,
    style: { transform: CSS.Transform.toString(transform), transition },
    dragProps: { ...attributes, ...listeners, 'aria-label': `${label} (drag to move)` },
    dragging: isDragging,
  });
}

function Column({
  status,
  count,
  isEditor,
  onQuickAdd,
  children,
}: {
  status: TaskStatus;
  count: number;
  isEditor: boolean;
  onQuickAdd: Props['onQuickAdd'];
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppableSafe(status, isEditor);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  return (
    <section
      ref={setNodeRef}
      className={`board__column${isOver ? ' is-over' : ''}`}
      aria-label={`${status.replace('_', ' ')} (${count})`}
      data-column={status}
    >
      <header className="board__head">
        <h2 className="board__title">
          <StatusBadge status={status} />
        </h2>
        <span className="meta">{count}</span>
      </header>
      <div className="board__cards">{children}</div>
      {isEditor &&
        (adding ? (
          <form
            className="board__add"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!title.trim()) return setAdding(false);
              await onQuickAdd(status, title.trim());
              setTitle('');
            }}
          >
            <input
              autoFocus
              className="input"
              value={title}
              placeholder="Task title, then Enter"
              aria-label="New task title"
              onChange={(e) => setTitle(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Escape' && setAdding(false)}
              onBlur={() => !title && setAdding(false)}
            />
          </form>
        ) : (
          <button type="button" className="board__add-btn" onClick={() => setAdding(true)}>
            + Add task
          </button>
        ))}
    </section>
  );
}

/** useDroppable must only run inside DndContext (editors); visitors get a plain ref. */
function useDroppableSafe(id: string, enabled: boolean) {
  // Hooks can't be conditional: both branches always call useDroppable, but visitors render outside DndContext,
  // where dnd-kit falls back to a no-op context.
  const d = useDroppable({ id, disabled: !enabled });
  return { setNodeRef: d.setNodeRef, isOver: enabled && d.isOver };
}
