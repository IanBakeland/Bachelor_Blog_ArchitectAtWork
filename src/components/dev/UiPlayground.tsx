// Interactive half of /dev/ui: every stateful UI component, wired to local state.
import { useState } from 'react';
import type { TagColor } from '../../config/site';
import { formatDuration } from '../../lib/time/duration';
import { Button, IconButton } from '../ui/Button';
import { Combobox, type ComboOption } from '../ui/Combobox';
import { ConfirmDialog, Dialog } from '../ui/Dialog';
import { DurationInput } from '../ui/DurationInput';
import { Checkbox, DateInput, Field, Input, Select, Textarea } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { toast } from '../ui/Toast';
import { Tooltip } from '../ui/Tooltip';
import './playground.css';

const palette: TagColor[] = ['stone', 'sand', 'sage', 'sky', 'lilac', 'rose'];

export default function UiPlayground() {
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(135);
  const [view, setView] = useState('list');
  const [tags, setTags] = useState<ComboOption[]>([
    { id: 'pitch-deck', label: 'Pitch deck', color: 'sand' },
    { id: 'week-1', label: 'Week 1', color: 'stone' },
    { id: 'research', label: 'Research', color: 'sage' },
  ]);
  const [selectedTags, setSelectedTags] = useState(['pitch-deck']);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const titleError =
    title.length > 0 && title.trim().length < 3 ? 'Use at least 3 characters.' : undefined;

  async function createTag(label: string): Promise<ComboOption> {
    await new Promise((r) => setTimeout(r, 400)); // stands in for the server action
    const option = {
      id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label,
      color: palette[tags.length % palette.length],
    };
    setTags((t) => [...t, option]);
    toast(`Tag “${label}” created`);
    return option;
  }

  return (
    <div className="playground">
      <section>
        <h3 className="sub">Buttons</h3>
        <div className="row">
          <Button variant="primary">Publish</Button>
          <Button>Save draft</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
        <div className="row">
          <Button size="sm">Small</Button>
          <Button>Medium</Button>
          <Button size="lg">Large</Button>
          <Button
            variant="primary"
            loading={loading}
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          >
            {loading ? 'Saving…' : 'Click to load'}
          </Button>
          <Button href="#s-components">
            <Icon name="plus" /> Link button
          </Button>
        </div>
        <div className="row">
          <Tooltip label="Edit post">
            <IconButton label="Edit">
              <Icon name="pencil" />
            </IconButton>
          </Tooltip>
          <Tooltip label="Delete entry">
            <IconButton label="Delete" variant="secondary">
              <Icon name="trash" />
            </IconButton>
          </Tooltip>
          <span className="meta">Hover or focus the icons for tooltips.</span>
        </div>
      </section>

      <section>
        <h3 className="sub">Form fields</h3>
        <div className="grid">
          <Field label="Title" hint="Shown on the blog overview." error={titleError}>
            <Input
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              placeholder="Type 1–2 letters to see an error"
            />
          </Field>
          <Field label="Category">
            <Select defaultValue="ux">
              <option value="ux">UX</option>
              <option value="design">Design</option>
              <option value="development">Development</option>
            </Select>
          </Field>
          <Field label="Date">
            <DateInput defaultValue="2026-11-03" />
          </Field>
          <div>
            <DurationInput value={minutes} onChange={setMinutes} />
            <p className="meta">
              = {formatDuration(minutes)} ({minutes} min)
            </p>
          </div>
          <Field label="Description" optional>
            <Textarea placeholder="What did you work on?" />
          </Field>
          <div className="stack">
            <Checkbox label="AI used for this post" />
            <Checkbox label="Disabled option" disabled />
          </div>
          <Combobox
            label="Tags"
            options={tags}
            value={selectedTags}
            onChange={setSelectedTags}
            onCreate={createTag}
            placeholder="Add tags…"
            hint="Type a new name and press Enter to create it."
          />
        </div>
      </section>

      <section>
        <h3 className="sub">View switcher</h3>
        <SegmentedControl
          label="View"
          value={view}
          onChange={setView}
          items={[
            { value: 'list', label: 'List' },
            { value: 'gallery', label: 'Gallery' },
          ]}
        />
      </section>

      <section>
        <h3 className="sub">Dialogs &amp; toasts</h3>
        <div className="row">
          <Button onClick={() => setDialogOpen(true)}>Open dialog</Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete entry…
          </Button>
          <Button onClick={() => toast('Post saved')}>Success toast</Button>
          <Button onClick={() => toast('Could not save. Check your connection.', 'error')}>
            Error toast
          </Button>
          <Button onClick={() => toast('Draft restored from this browser', 'info')}>
            Info toast
          </Button>
        </div>
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Log time"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setDialogOpen(false);
                toast(`Logged ${formatDuration(minutes)}`);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="stack">
          <DurationInput value={minutes} onChange={setMinutes} />
          <Field label="Description" optional>
            <Textarea />
          </Field>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this time entry?"
        message="2h 15m on 3 Nov will be removed from the totals. This can't be undone."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          await new Promise((r) => setTimeout(r, 600));
          setConfirmOpen(false);
          toast('Entry deleted');
        }}
      />
    </div>
  );
}
