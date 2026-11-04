import { actions } from 'astro:actions';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CATEGORIES, type Category } from '../../config/categories';
import { emit, on, type TimeEntryDTO } from '../../lib/client/events';
import { today } from '../../lib/time/dates';
import { formatDuration, isValidDuration } from '../../lib/time/duration';
import { Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { Dialog } from '../ui/Dialog';
import { DurationInput } from '../ui/DurationInput';
import { DateInput, Field, Input, Select } from '../ui/Field';
import { SegmentedControl } from '../ui/SegmentedControl';
import { toast } from '../ui/Toast';
import './quick-log.css';

type Options = Awaited<ReturnType<typeof actions.timeEntries.options.orThrow>>;

interface Form {
  /** One id when editing; several when logging for more people at once. */
  userIds: string[];
  date: string;
  minutes: number;
  description: string;
  postId: string;
  taskId: string;
  category: Category | '';
}

const FUTURE_DATE = 'FUTURE_DATE';

/** The one "Log time" dialog: header button, "T" shortcut, and app:log-time events (posts, tasks, overview). */
export default function QuickLogTime({ me }: { me: string }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TimeEntryDTO | null>(null);
  const [form, setForm] = useState<Form>(() => blank(me));
  const [options, setOptions] = useState<Options | null>(null);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmFuture, setConfirmFuture] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function blank(userId: string): Form {
    return {
      userIds: [userId],
      date: today(),
      minutes: 0,
      description: '',
      postId: '',
      taskId: '',
      category: '',
    };
  }

  async function loadOptions() {
    if (options) return;
    const { data, error: e } = await actions.timeEntries.options();
    if (e) toast(e.message, 'error');
    else setOptions(data);
  }

  // Open from anywhere.
  useEffect(
    () =>
      on('app:log-time', ({ entry, preset }) => {
        setEditing(entry ?? null);
        setForm(
          entry
            ? {
                userIds: [entry.userId],
                date: entry.date,
                minutes: entry.durationMinutes,
                description: entry.description,
                postId: entry.postId ?? '',
                taskId: entry.taskId ?? '',
                category: entry.category ?? '',
              }
            : { ...blank(me), postId: preset?.postId ?? '', taskId: preset?.taskId ?? '' },
        );
        setCategoryTouched(Boolean(entry?.category));
        setError(null);
        setConfirmFuture(false);
        setOpen(true);
        void loadOptions();
      }),
    // me is stable; options is included so the handler sees loaded options
    [me, options],
  );

  // Header button (rendered by Astro) and the "T" shortcut.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const trigger = (e.target as Element | null)?.closest('[data-log-time]');
      if (!trigger) return;
      e.preventDefault();
      emit('app:log-time', {});
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't' || e.metaKey || e.ctrlKey || e.altKey || open) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))
        return;
      e.preventDefault();
      emit('app:log-time', {});
    };
    document.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey);
    if (new URLSearchParams(window.location.search).get('log') === '1') emit('app:log-time', {});
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Focus the hours field when the dialog opens: click, type, Enter.
  useEffect(() => {
    if (open)
      window.setTimeout(
        () =>
          formRef.current?.querySelector<HTMLInputElement>('input[aria-label="Hours"]')?.select(),
        0,
      );
  }, [open]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function linkPost(postId: string) {
    const cat = options?.posts.find((p) => p.id === postId)?.category as Category | undefined;
    setForm((f) => ({ ...f, postId, category: !categoryTouched && cat ? cat : f.category }));
  }
  function linkTask(taskId: string) {
    const cat = options?.tasks.find((t) => t.id === taskId)?.category as Category | undefined;
    setForm((f) => ({ ...f, taskId, category: !categoryTouched && cat ? cat : f.category }));
  }

  async function submit(e?: FormEvent, allowFuture = false) {
    e?.preventDefault();
    if (!isValidDuration(form.minutes)) {
      setError(
        form.minutes > 1440
          ? 'A day has at most 24 hours.'
          : 'Enter how long you worked (at least 1 minute).',
      );
      return;
    }
    if (!form.userIds.length) {
      setError('Pick at least one team member.');
      return;
    }
    setBusy(true);
    setError(null);
    const entry = {
      date: form.date,
      durationMinutes: form.minutes,
      description: form.description,
      postId: form.postId || undefined,
      taskId: form.taskId || undefined,
      category: form.category || undefined,
    };
    const result = editing
      ? await actions.timeEntries.update({
          id: editing.id,
          entry: { ...entry, userId: form.userIds[0] ?? me },
          allowFuture,
        })
      : await actions.timeEntries.create({ ...entry, userIds: form.userIds, allowFuture });
    setBusy(false);
    if (result.error) {
      if (result.error.message === FUTURE_DATE) setConfirmFuture(true);
      else setError(result.error.message);
      return;
    }
    const saved = Array.isArray(result.data) ? result.data : [result.data];
    saved.forEach((entry) => emit('app:time-saved', { entry, created: !editing }));
    const people = saved.length > 1 ? ` for ${saved.length} people` : '';
    toast(editing ? 'Entry updated' : `Logged ${formatDuration(form.minutes)}${people}`);
    setOpen(false);
  }

  const postOptions = (options?.posts ?? []).map((p) => ({
    id: p.id,
    label: p.draft ? `${p.title} (draft)` : p.title,
  }));
  const taskOptions = (options?.tasks ?? []).map((t) => ({ id: t.id, label: t.title }));
  const people = options?.people ?? [{ id: me, name: 'Me' }];
  const personLabel = (p: { id: string; name: string }) =>
    p.id === me ? `${p.name} (me)` : p.name;

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={editing ? 'Edit time entry' : 'Log time'}
      footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={() => formRef.current?.requestSubmit()}>
            {editing ? 'Save changes' : 'Log time'}
          </Button>
        </>
      }
    >
      <form ref={formRef} className="quick-log" onSubmit={(e) => void submit(e)} noValidate>
        <div className="quick-log__row">
          <DurationInput
            value={form.minutes}
            onChange={(m) => set('minutes', m)}
            label="How long?"
            error={error ?? undefined}
          />
          <Field label="Date">
            <DateInput
              required
              value={form.date}
              onChange={(e) => set('date', e.currentTarget.value)}
            />
          </Field>
        </div>
        <Field label="What did you do?" optional>
          <Input
            value={form.description}
            maxLength={2000}
            onChange={(e) => set('description', e.currentTarget.value)}
            placeholder="e.g. Interviews with two architects"
          />
        </Field>
        <details
          className="quick-log__more"
          open={Boolean(editing || form.postId || form.taskId || form.userIds.join() !== me)}
        >
          <summary>Person, post, task and category</summary>
          <div className="quick-log__grid">
            {editing ? (
              <Field label="Team member">
                <Select
                  value={form.userIds[0] ?? me}
                  onChange={(e) => set('userIds', [e.currentTarget.value])}
                >
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {personLabel(p)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Combobox
                label="Team members"
                options={people.map((p) => ({ id: p.id, label: personLabel(p) }))}
                value={form.userIds}
                onChange={(ids) => set('userIds', ids)}
                placeholder="Add a team member…"
                hint="Each person gets their own entry with this time."
              />
            )}
            <Combobox
              single
              label="Post"
              options={postOptions}
              value={form.postId ? [form.postId] : []}
              onChange={(ids) => linkPost(ids[0] ?? '')}
              placeholder="Search posts…"
            />
            <Combobox
              single
              label="Task"
              options={taskOptions}
              value={form.taskId ? [form.taskId] : []}
              onChange={(ids) => linkTask(ids[0] ?? '')}
              placeholder="Search tasks…"
            />
            <div className="field">
              <span className="field__label">Category</span>
              <SegmentedControl
                label="Category"
                value={form.category}
                onChange={(c) => {
                  setCategoryTouched(true);
                  set('category', c as Category | '');
                }}
                items={[
                  { value: '', label: 'None' },
                  ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
                ]}
              />
            </div>
          </div>
        </details>
        {confirmFuture && (
          <div className="quick-log__warn" role="alert">
            <span>{form.date} is in the future. Log it anyway?</span>
            <Button size="sm" onClick={() => void submit(undefined, true)} loading={busy}>
              Yes, log it
            </Button>
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
