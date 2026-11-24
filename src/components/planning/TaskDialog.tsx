import { actions, isInputError } from 'astro:actions';
import { useEffect, useState } from 'react';
import { CATEGORIES, type Category } from '../../config/categories';
import { TASK_STATUSES, type TaskStatus } from '../../config/statuses';
import { emit } from '../../lib/client/events';
import type { TaskDTO } from '../../lib/planning/tasks';
import { formatDuration } from '../../lib/time/duration';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Combobox, type ComboOption } from '../ui/Combobox';
import { ConfirmDialog, Dialog } from '../ui/Dialog';
import { DurationInput } from '../ui/DurationInput';
import { DateInput, Field, Input, Select, Textarea } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { toast } from '../ui/Toast';
import type { Person, PostOption, TagOption, TaskEntry } from './types';
import { formatDay, formatWeekRange } from '../../lib/time/dates';
import { SITE } from '../../config/site';
import { projectWeek } from '../../lib/stats';
import { addDays, weekStart } from '../../lib/time/weeks';

/** Mondays of the project weeks, week 1 up to two weeks past the deadline. */
const FIRST = weekStart(SITE.projectStart);
const WEEKS = Array.from({ length: projectWeek(SITE.deadline, SITE.projectStart) + 2 }, (_, i) =>
  addDays(FIRST, 7 * i),
);

interface Props {
  open: boolean;
  /** Current editor: always offered as assignee. */
  me: string;
  task: TaskDTO | null;
  defaultStatus: TaskStatus;
  /** Planning week for a new task (Monday). */
  defaultWeek: string;
  people: Person[];
  tags: TagOption[];
  posts: PostOption[];
  minutesLogged: number;
  entries: TaskEntry[];
  onClose: () => void;
  onSaved: (task: TaskDTO, created: boolean) => void;
  onDeleted: (id: string) => void;
  onTagCreated: (tag: TagOption) => void;
}

interface Form {
  title: string;
  description: string;
  status: TaskStatus;
  assigneeIds: string[];
  category: Category | '';
  tagIds: string[];
  startDate: string;
  dueDate: string;
  week: string;
  relatedPostId: string;
  estimatedMinutes: number;
}

const toForm = (t: TaskDTO | null, status: TaskStatus, week: string): Form => ({
  title: t?.title ?? '',
  description: t?.description ?? '',
  status: t?.status ?? status,
  assigneeIds: t?.assigneeIds ?? [],
  category: t?.category ?? '',
  tagIds: t?.tagIds ?? [],
  startDate: t?.startDate ?? '',
  dueDate: t?.dueDate ?? '',
  week: t ? (t.week ?? '') : week,
  relatedPostId: t?.relatedPostId ?? '',
  estimatedMinutes: t?.estimatedMinutes ?? 0,
});

export function TaskDialog({
  open,
  me,
  task,
  defaultStatus,
  defaultWeek,
  people,
  tags,
  posts,
  minutesLogged,
  entries,
  onClose,
  onSaved,
  onDeleted,
  onTagCreated,
}: Props) {
  const [form, setForm] = useState<Form>(() => toForm(task, defaultStatus, defaultWeek));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(toForm(task, defaultStatus, defaultWeek));
      setErrors({});
    }
  }, [open, task, defaultStatus, defaultWeek]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function createTag(name: string): Promise<ComboOption> {
    const { data, error } = await actions.tags.create({ name });
    if (error) throw new Error(error.message);
    const tag = { id: data.tag.id, name: data.tag.name, color: data.tag.color };
    onTagCreated(tag);
    return { id: tag.id, label: tag.name, color: tag.color };
  }

  async function save() {
    if (!form.title.trim()) return setErrors({ title: 'Add a task title.' });
    if (form.startDate && form.dueDate && form.startDate > form.dueDate)
      return setErrors({ dueDate: 'The due date must be after the start date.' });
    setBusy(true);
    const input = {
      title: form.title,
      description: form.description,
      status: form.status,
      assigneeIds: form.assigneeIds,
      tagIds: form.tagIds,
      category: form.category || undefined,
      startDate: form.startDate || undefined,
      dueDate: form.dueDate || undefined,
      week: form.week || undefined,
      relatedPostId: form.relatedPostId || undefined,
      estimatedMinutes: form.estimatedMinutes || undefined,
    };
    const result = task
      ? await actions.tasks.update({ id: task.id, task: input })
      : await actions.tasks.create(input);
    setBusy(false);
    if (result.error) {
      if (isInputError(result.error)) {
        setErrors(
          Object.fromEntries(
            Object.entries(result.error.fields).map(([k, v]) => [
              k.replace(/^task\./, ''),
              v?.[0] ?? 'Invalid',
            ]),
          ),
        );
      }
      toast(result.error.message || 'Could not save the task.', 'error');
      return;
    }
    onSaved(result.data, !task);
    toast(task ? 'Task updated' : 'Task created');
  }

  return (
    <>
      <Dialog
        open={open && !confirmDelete}
        // Hiding this dialog to show the delete confirmation is not a real close.
        onClose={() => !confirmDelete && onClose()}
        title={task ? 'Edit task' : 'New task'}
        wide
        footer={
          <>
            {task && (
              <Button
                variant="ghost"
                className="task-dialog__delete"
                onClick={() => setConfirmDelete(true)}
              >
                <Icon name="trash" /> Delete
              </Button>
            )}
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void save()}>
              {task ? 'Save changes' : 'Create task'}
            </Button>
          </>
        }
      >
        <form
          className="task-dialog"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          noValidate
        >
          <Field label="Title" error={errors.title}>
            <Input
              autoFocus
              value={form.title}
              maxLength={200}
              onChange={(e) => set('title', e.currentTarget.value)}
            />
          </Field>
          <Field label="Description" optional>
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => set('description', e.currentTarget.value)}
            />
          </Field>

          <div className="task-dialog__grid">
            <div className="field">
              <span className="field__label">Status</span>
              <SegmentedControl
                label="Status"
                value={form.status}
                onChange={(s) => set('status', s as TaskStatus)}
                items={TASK_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
              />
            </div>
            <div className="field">
              <span className="field__label">Category</span>
              <SegmentedControl
                label="Category"
                value={form.category}
                onChange={(c) => set('category', c as Category | '')}
                items={[
                  { value: '', label: 'None' },
                  ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
                ]}
              />
            </div>
          </div>

          <fieldset className="field task-dialog__people">
            <legend className="field__label">Assignees</legend>
            <div className="task-dialog__toggles">
              {people
                .filter((p) => p.active || p.id === me || form.assigneeIds.includes(p.id))
                .map((p) => {
                  const on = form.assigneeIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="person-pill"
                      aria-pressed={on}
                      onClick={() =>
                        set(
                          'assigneeIds',
                          on
                            ? form.assigneeIds.filter((id) => id !== p.id)
                            : [...form.assigneeIds, p.id],
                        )
                      }
                    >
                      <Avatar person={p} size="sm" decorative />
                      {p.name}
                    </button>
                  );
                })}
            </div>
          </fieldset>

          <Field label="Week" optional>
            <Select value={form.week} onChange={(e) => set('week', e.currentTarget.value)}>
              <option value="">No week</option>
              {[...new Set([...WEEKS, form.week].filter(Boolean))].sort().map((w) => (
                <option key={w} value={w}>
                  Week {projectWeek(w, SITE.projectStart)} · {formatWeekRange(w)}
                </option>
              ))}
            </Select>
          </Field>

          <Combobox
            label="Tags"
            options={tags.map((t) => ({ id: t.id, label: t.name, color: t.color }))}
            value={form.tagIds}
            onChange={(ids) => set('tagIds', ids)}
            onCreate={createTag}
            placeholder="Add tags…"
          />

          <div className="task-dialog__grid">
            <Field label="Start date" optional>
              <DateInput
                value={form.startDate}
                onChange={(e) => set('startDate', e.currentTarget.value)}
              />
            </Field>
            <Field label="Due date" optional error={errors.dueDate}>
              <DateInput
                value={form.dueDate}
                min={form.startDate || undefined}
                onChange={(e) => set('dueDate', e.currentTarget.value)}
              />
            </Field>
          </div>

          <Combobox
            single
            label="Related post"
            options={posts.map((p) => ({ id: p.id, label: p.title }))}
            value={form.relatedPostId ? [form.relatedPostId] : []}
            onChange={(ids) => set('relatedPostId', ids[0] ?? '')}
            placeholder="Search posts…"
          />

          <div className="task-dialog__grid">
            <DurationInput
              label="Estimate"
              value={form.estimatedMinutes}
              onChange={(m) => set('estimatedMinutes', m)}
            />
            {task && (
              <div className="field">
                <span className="field__label">Time logged</span>
                <span className="task-dialog__actual">
                  <span className="meta" data-testid="task-actual">
                    {formatDuration(minutesLogged)}
                    {form.estimatedMinutes > 0 && ` of ${formatDuration(form.estimatedMinutes)}`}
                  </span>
                  <Button
                    size="sm"
                    onClick={() => emit('app:log-time', { preset: { taskId: task.id } })}
                  >
                    <Icon name="clock" /> Log time
                  </Button>
                </span>
              </div>
            )}
          </div>
          {task && entries.length > 0 && (
            <div className="field">
              <span className="field__label">Time entries on this task</span>
              <ul className="task-dialog__entries">
                {[...entries]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((e) => (
                    <li key={e.id}>
                      <span className="meta">{formatDay(e.date)}</span>
                      <span>
                        {e.userIds
                          .map((id) => people.find((p) => p.id === id)?.name ?? '—')
                          .join(', ')}
                      </span>
                      <span className="meta">
                        {formatDuration(e.durationMinutes)}
                        {e.userIds.length > 1 && ' each'}
                      </span>
                      <span className="task-dialog__entry-desc">{e.description}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <button type="submit" hidden />
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        message={
          minutesLogged > 0
            ? `“${task?.title}” will be deleted. The ${formatDuration(minutesLogged)} logged on it stays in the totals and is unlinked from the task.`
            : `“${task?.title}” will be deleted. This can't be undone.`
        }
        confirmLabel="Delete task"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!task) return;
          const { data, error } = await actions.tasks.delete({ id: task.id });
          if (error) return toast(error.message, 'error');
          setConfirmDelete(false);
          onDeleted(task.id);
          toast(
            data.unlinkedEntries
              ? `Task deleted · ${data.unlinkedEntries} time entries kept`
              : 'Task deleted',
          );
        }}
      />
    </>
  );
}
