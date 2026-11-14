import { useState } from 'react';
import { TASK_STATUSES, type TaskStatus } from '../../config/statuses';
import { isOverdue, sortTasks, type TaskDTO, type TaskSortKey } from '../../lib/planning/tasks';
import { formatDay } from '../../lib/time/dates';
import { AvatarStack } from '../ui/Avatar';
import { CategoryBadge, StatusBadge, TagChip } from '../ui/Badges';
import type { Person, TagOption } from './types';

interface Props {
  tasks: TaskDTO[];
  people: Map<string, Person>;
  tags: Map<string, TagOption>;
  today: string;
  isEditor: boolean;
  onOpen: (task: TaskDTO) => void;
  onStatus: (task: TaskDTO, status: TaskStatus) => void;
}

export function TaskList({ tasks, people, tags, today, isEditor, onOpen, onStatus }: Props) {
  const [sort, setSort] = useState<{ key: TaskSortKey; dir: 1 | -1 }>({ key: 'dueDate', dir: 1 });
  const rows = sortTasks(tasks, sort.key, sort.dir);
  const head = (key: TaskSortKey, label: string) => (
    <th
      scope="col"
      aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}
      >
        {label}
      </button>
    </th>
  );
  return (
    <div className="table-scroll">
      <table className="task-table">
        <thead>
          <tr>
            {head('title', 'Task')}
            {head('status', 'Status')}
            <th scope="col">Assignees</th>
            <th scope="col">Tags</th>
            {head('dueDate', 'Due')}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} data-task={t.id}>
              <td>
                <span className="task-table__title">
                  {isEditor ? (
                    <button type="button" className="link-button" onClick={() => onOpen(t)}>
                      {t.title}
                    </button>
                  ) : (
                    t.title
                  )}
                  {t.category && <CategoryBadge category={t.category} />}
                </span>
                {t.description.trim() && (
                  <p className="task-card__desc task-table__desc" title={t.description}>
                    {t.description}
                  </p>
                )}
              </td>
              <td>
                {isEditor ? (
                  <select
                    className="input task-table__status"
                    aria-label={`Status of ${t.title}`}
                    value={t.status}
                    onChange={(e) => onStatus(t, e.currentTarget.value as TaskStatus)}
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <StatusBadge status={t.status} />
                )}
              </td>
              <td>
                <AvatarStack
                  people={t.assigneeIds.map((id) => people.get(id)).filter((p) => p !== undefined)}
                />
              </td>
              <td>
                <span className="task-table__tags">
                  {t.tagIds
                    .map((id) => tags.get(id))
                    .map(
                      (tag) => tag && <TagChip key={tag.id} name={tag.name} color={tag.color} />,
                    )}
                </span>
              </td>
              <td className={`meta${isOverdue(t, today) ? ' is-overdue' : ''}`}>
                {t.dueDate ? formatDay(t.dueDate) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
