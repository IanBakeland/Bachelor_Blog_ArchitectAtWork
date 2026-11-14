import type { CSSProperties, ReactNode } from 'react';
import { formatDay } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';
import { SITE } from '../../config/site';
import { isOverdue, taskWeek, type TaskDTO } from '../../lib/planning/tasks';
import { projectWeek } from '../../lib/stats';
import { AvatarStack } from '../ui/Avatar';
import { TagChip } from '../ui/Badges';
import type { Person, PostOption, TagOption } from './types';

interface Props {
  task: TaskDTO;
  people: Map<string, Person>;
  tags: Map<string, TagOption>;
  posts: Map<string, PostOption>;
  minutes: number;
  today: string;
  /** Monday of the shown planning week: cards planned earlier get a "From week N" note. */
  week?: string;
  onOpen?: () => void;
  /** Drag handle props etc. from the board. */
  dragProps?: Record<string, unknown>;
  style?: CSSProperties;
  innerRef?: (el: HTMLElement | null) => void;
  dragging?: boolean;
  extra?: ReactNode;
}

/** Kanban card. The whole card is draggable (pointer + keyboard via the board); the title opens the task. */
export function TaskCard({
  task,
  people,
  tags,
  posts,
  minutes,
  today,
  week,
  onOpen,
  dragProps,
  style,
  innerRef,
  dragging,
}: Props) {
  const overdue = isOverdue(task, today);
  const assignees = task.assigneeIds.map((id) => people.get(id)).filter((p) => p !== undefined);
  const post = task.relatedPostId ? posts.get(task.relatedPostId) : undefined;
  const planned = taskWeek(task);
  const carried = week !== undefined && planned !== undefined && planned < week;
  return (
    <div
      ref={innerRef}
      style={style}
      className={`task-card${task.category ? ` task-card--${task.category}` : ''}${dragging ? ' is-dragging' : ''}`}
      data-task={task.id}
      {...dragProps}
    >
      {onOpen ? (
        <button type="button" className="task-card__title" onClick={onOpen}>
          {task.title}
        </button>
      ) : (
        <h3 className="task-card__title">{task.title}</h3>
      )}
      {task.description.trim() && (
        <p className="task-card__desc" title={task.description}>
          {task.description}
        </p>
      )}
      {carried && (
        <span className="task-card__carried meta">
          From week {projectWeek(planned, SITE.projectStart)}
        </span>
      )}
      {task.tagIds.length > 0 && (
        <span className="task-card__tags">
          {task.tagIds
            .map((id) => tags.get(id))
            .map((t) => t && <TagChip key={t.id} name={t.name} color={t.color} />)}
        </span>
      )}
      {post && (
        <span className="task-card__post meta">
          ↳ {post.slug ? <a href={`/blog/${post.slug}`}>{post.title}</a> : post.title}
        </span>
      )}
      <span className="task-card__meta">
        {assignees.length > 0 && <AvatarStack people={assignees} />}
        {task.dueDate && (
          <span className={`meta task-card__due${overdue ? ' is-overdue' : ''}`}>
            {overdue ? 'Overdue · ' : ''}
            {formatDay(task.dueDate).replace(/ \d{4}$/, '')}
          </span>
        )}
        {(minutes > 0 || task.estimatedMinutes) && (
          <span className="meta task-card__time" title="Time logged / estimate">
            {formatDuration(minutes)}
            {task.estimatedMinutes ? ` / ${formatDuration(task.estimatedMinutes)}` : ''}
          </span>
        )}
      </span>
    </div>
  );
}
