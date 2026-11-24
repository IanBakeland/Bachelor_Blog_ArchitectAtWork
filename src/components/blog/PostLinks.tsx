import { actions } from 'astro:actions';
import { useEffect, useState } from 'react';
import { statusLabel, type TaskStatus } from '../../config/statuses';
import { emit, on, type TimeEntryDTO } from '../../lib/client/events';
import { personMinutes } from '../../lib/time/aggregate';
import { formatDay } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';
import { Button, IconButton } from '../ui/Button';
import { StatusBadge } from '../ui/Badges';
import { Combobox } from '../ui/Combobox';
import { Icon } from '../ui/Icon';
import { toast } from '../ui/Toast';

export interface LinkTask {
  id: string;
  title: string;
  status: TaskStatus;
  relatedPostId?: string;
}

interface Props {
  postId: string | undefined;
  me: string;
  names: Record<string, string>;
  entries: TimeEntryDTO[];
  tasks: LinkTask[];
}

/** Post editor side panels: time logged on this post, and its tasks (link existing or create). */
export function PostLinks({
  postId,
  me,
  names,
  entries: initialEntries,
  tasks: initialTasks,
}: Props) {
  const [entries, setEntries] = useState(initialEntries);
  const [tasks, setTasks] = useState(initialTasks);
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const offSaved = on('app:time-saved', ({ entry }) =>
      setEntries((list) => {
        const rest = list.filter((e) => e.id !== entry.id);
        return entry.postId === postId ? [entry, ...rest] : rest; // re-linked elsewhere → drop from this post
      }),
    );
    const offDeleted = on('app:time-deleted', ({ id }) =>
      setEntries((list) => list.filter((e) => e.id !== id)),
    );
    return () => {
      offSaved();
      offDeleted();
    };
  }, [postId]);

  if (!postId) {
    return (
      <section className="post-form__panel">
        <p className="field__label">Time &amp; tasks</p>
        <p className="meta">Save the post first, then you can log time and link tasks here.</p>
      </section>
    );
  }

  const linked = tasks.filter((t) => t.relatedPostId === postId);
  const linkable = tasks.filter((t) => t.relatedPostId !== postId);
  const total = entries.reduce((s, e) => s + personMinutes(e), 0);

  async function link(id: string, to: string | null) {
    const { data, error } = await actions.tasks.link({ id, postId: to });
    if (error) return toast(error.message, 'error');
    setTasks((list) =>
      list.map((t) => (t.id === id ? { ...t, relatedPostId: data.relatedPostId } : t)),
    );
  }

  async function createTask() {
    if (!newTitle.trim() || !postId) return;
    setBusy(true);
    const { data, error } = await actions.tasks.create({
      title: newTitle.trim(),
      description: '',
      status: 'not_started',
      assigneeIds: [me],
      tagIds: [],
      relatedPostId: postId,
    });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    setTasks((list) => [
      ...list,
      { id: data.id, title: data.title, status: data.status, relatedPostId: postId },
    ]);
    setNewTitle('');
    toast('Task created and linked');
  }

  return (
    <>
      <section className="post-form__panel" aria-labelledby="time-panel">
        <p className="field__label" id="time-panel">
          Time <span className="meta">{formatDuration(total)}</span>
        </p>
        {entries.length > 0 && (
          <ul className="post-links__list">
            {entries.map((e) => (
              <li key={e.id}>
                <span className="meta">{formatDay(e.date).replace(/ \d{4}$/, '')}</span>
                <span>{e.userIds.map((id) => names[id] ?? '—').join(', ')}</span>
                <span className="meta">
                  {formatDuration(e.durationMinutes)}
                  {e.userIds.length > 1 && ' each'}
                </span>
                <IconButton
                  label="Edit time entry"
                  size="sm"
                  onClick={() => emit('app:log-time', { entry: e })}
                >
                  <Icon name="pencil" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <Button size="sm" onClick={() => emit('app:log-time', { preset: { postId } })}>
          <Icon name="clock" /> Log time on this post
        </Button>
      </section>

      <section className="post-form__panel" aria-labelledby="tasks-panel">
        <p className="field__label" id="tasks-panel">
          Tasks
        </p>
        {linked.length > 0 && (
          <ul className="post-links__list">
            {linked.map((t) => (
              <li key={t.id}>
                <StatusBadge status={t.status} />
                <span className="post-links__title">{t.title}</span>
                <IconButton
                  label={`Unlink ${t.title}`}
                  size="sm"
                  onClick={() => void link(t.id, null)}
                >
                  <Icon name="x" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <Combobox
          single
          label="Link an existing task"
          options={linkable.map((t) => ({
            id: t.id,
            label: `${t.title} · ${statusLabel(t.status)}`,
          }))}
          value={[]}
          onChange={(ids) => ids[0] && void link(ids[0], postId)}
          placeholder="Search tasks…"
        />
        {/* Not a <form>: this panel lives inside the post form, and nested forms submit the outer one. */}
        <div className="post-links__new">
          <input
            className="input"
            value={newTitle}
            placeholder="New task for this post"
            aria-label="New task for this post"
            onChange={(e) => setNewTitle(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault(); // don't submit the post form
                void createTask();
              }
            }}
          />
          <Button
            size="sm"
            loading={busy}
            disabled={!newTitle.trim()}
            onClick={() => void createTask()}
          >
            Add
          </Button>
        </div>
      </section>
    </>
  );
}
