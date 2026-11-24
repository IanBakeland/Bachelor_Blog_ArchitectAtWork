import type { Editor as TiptapEditor, JSONContent } from '@tiptap/core';
import { actions, isInputError } from 'astro:actions';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { CATEGORIES, type Category } from '../../config/categories';
import { MAX_POST_FILES } from '../../config/uploads';
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_HINT,
  IMAGE_ACCEPT,
  IMAGE_HINT,
  uploadDocument,
  uploadError,
  uploadImage,
} from '../../lib/client/upload';
import { formatBytes } from '../../lib/files';
import type { PostAttachment } from '../../lib/models';
import { formatTime, today } from '../../lib/time/dates';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Combobox, type ComboOption } from '../ui/Combobox';
import { ConfirmDialog } from '../ui/Dialog';
import { Checkbox, DateInput, Field, Input, Textarea } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Skeleton } from '../ui/Skeleton';
import { toast } from '../ui/Toast';
import { UploadProgress } from '../ui/UploadProgress';
import type { TimeEntryDTO } from '../../lib/client/events';
import { PostLinks, type LinkTask } from './PostLinks';
import './post-form.css';

const Editor = lazy(() => import('../editor/Editor'));

export interface PostFormValues {
  title: string;
  excerpt: string;
  category: Category | '';
  tagIds: string[];
  contributorIds: string[];
  status: 'draft' | 'published';
  publishedAt: string; // 'YYYY-MM-DD' or ''
  aiUsed: boolean;
  aiNotes: string;
  coverImage?: { url: string; path: string; alt: string };
  attachments: PostAttachment[];
}

interface PostFormProps {
  post?: PostFormValues & { id: string; slug: string; content: JSONContent; updatedAt: string };
  author: AvatarPerson;
  people: (AvatarPerson & { id: string })[];
  tags: ComboOption[];
  me: string;
  names: Record<string, string>;
  linkTasks: LinkTask[];
  entries: TimeEntryDTO[];
}

const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };
const EMPTY: PostFormValues = {
  title: '',
  excerpt: '',
  category: '',
  tagIds: [],
  contributorIds: [],
  status: 'draft',
  publishedAt: '',
  aiUsed: false,
  aiNotes: '',
  attachments: [],
};

interface Backup {
  savedAt: string;
  values: PostFormValues;
  content: JSONContent;
}

export default function PostForm({
  post,
  author,
  people,
  tags: initialTags,
  me,
  names,
  linkTasks,
  entries,
}: PostFormProps) {
  const [postId, setPostId] = useState(post?.id);
  const [slug, setSlug] = useState(post?.slug);
  const [values, setValues] = useState<PostFormValues>(post ? { ...EMPTY, ...post } : EMPTY);
  const content = useRef<JSONContent>(post?.content ?? EMPTY_DOC);
  const [editorKey, setEditorKey] = useState(0);
  const [tags, setTags] = useState(initialTags);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(post ? new Date(post.updatedAt) : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [backup, setBackup] = useState<Backup | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [coverUpload, setCoverUpload] = useState<{ name: string; percent: number } | null>(null);
  const [fileUpload, setFileUpload] = useState<{ name: string; percent: number } | null>(null);

  const backupKey = `post-backup:${postId ?? 'new'}`;

  const set = <K extends keyof PostFormValues>(key: K, value: PostFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setDirty(true);
  };

  // Offer to restore a local backup that is newer than the saved version.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(backupKey);
      if (!raw) return;
      const found = JSON.parse(raw) as Backup;
      if (!post || new Date(found.savedAt) > new Date(post.updatedAt)) setBackup(found);
      else localStorage.removeItem(backupKey);
    } catch {
      // Storage unavailable: no backup feature.
    }
    // Only on first mount.
  }, []);

  // Keep a local backup while there are unsaved changes (debounced).
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          backupKey,
          JSON.stringify({ savedAt: new Date().toISOString(), values, content: content.current }),
        );
      } catch {
        // Quota or private mode: skip.
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [dirty, values, backupKey]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const save = useCallback(
    async (override?: Partial<PostFormValues>) => {
      const v = { ...values, ...override };
      const problems: Record<string, string> = {};
      if (!v.title.trim()) problems.title = 'Add a title.';
      if (v.status === 'published' && !v.publishedAt)
        problems.publishedAt = 'Choose a publication date.';
      setErrors(problems);
      if (Object.keys(problems).length) {
        toast('Some fields need attention.', 'error');
        return;
      }

      setSaving(true);
      const input = {
        title: v.title,
        excerpt: v.excerpt,
        content: content.current as { type: 'doc' },
        coverImage: v.coverImage,
        attachments: v.attachments,
        category: v.category || undefined,
        tagIds: v.tagIds,
        contributorIds: v.contributorIds,
        status: v.status,
        publishedAt: v.publishedAt || undefined,
        aiUsed: v.aiUsed,
        aiNotes: v.aiNotes || undefined,
      };
      const result = postId
        ? await actions.posts.update({ id: postId, post: input })
        : await actions.posts.create(input);
      setSaving(false);

      if (result.error) {
        if (isInputError(result.error)) {
          setErrors(
            Object.fromEntries(
              Object.entries(result.error.fields).map(([k, msgs]) => [
                k.replace(/^post\./, ''),
                msgs?.[0] ?? 'Invalid',
              ]),
            ),
          );
        }
        toast(result.error.message || 'Could not save.', 'error');
        return;
      }

      setValues(v);
      setDirty(false);
      setSavedAt(new Date());
      setSlug(result.data.slug);
      try {
        localStorage.removeItem(backupKey);
      } catch {
        // ignore
      }
      if (!postId) {
        setPostId(result.data.id);
        window.history.replaceState(null, '', `/blog/${result.data.id}/edit`);
      }
      if (v.status === 'published')
        toast(
          'Your post is online',
          'success',
          { href: `/blog/${result.data.slug}`, label: 'View post' },
          10_000,
        );
      else toast('Draft saved');
    },
    [values, postId, backupKey],
  );

  // Ctrl/Cmd + S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  async function createTag(name: string): Promise<ComboOption> {
    const { data, error } = await actions.tags.create({ name });
    if (error) throw new Error(error.message);
    const option = { id: data.tag.id, label: data.tag.name, color: data.tag.color };
    if (data.created) {
      setTags((t) => [...t, option].sort((a, b) => a.label.localeCompare(b.label)));
      toast(`Tag “${data.tag.name}” created`);
    }
    return option;
  }

  async function onCover(file: File | undefined) {
    if (!file) return;
    setCoverUpload({ name: file.name, percent: 0 });
    try {
      const { url, pathname } = await uploadImage(file, 'covers', (percent) =>
        setCoverUpload({ name: file.name, percent }),
      );
      set('coverImage', { url, path: pathname, alt: values.coverImage?.alt || values.title });
    } catch (err) {
      const [message, link] = uploadError(err);
      toast(message, 'error', link);
    } finally {
      setCoverUpload(null);
    }
  }

  async function onDocument(file: File | undefined) {
    if (!file) return;
    setFileUpload({ name: file.name, percent: 0 });
    try {
      const doc = await uploadDocument(file, (percent) =>
        setFileUpload({ name: file.name, percent }),
      );
      setValues((v) => ({ ...v, attachments: [...v.attachments, doc] }));
      setDirty(true);
    } catch (err) {
      const [message, link] = uploadError(err);
      toast(message, 'error', link);
    } finally {
      setFileUpload(null);
    }
  }

  function setStatus(status: 'draft' | 'published') {
    setValues((v) => ({
      ...v,
      status,
      publishedAt: status === 'published' && !v.publishedAt ? today() : v.publishedAt,
    }));
    setDirty(true);
  }

  const onEditorChange = useCallback((editor: TiptapEditor) => {
    content.current = editor.getJSON();
    setDirty(true);
  }, []);

  return (
    <form
      className="post-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      noValidate
    >
      <div className="post-form__bar">
        <span className="post-form__state meta" role="status" aria-live="polite">
          {saving
            ? 'Saving…'
            : dirty
              ? 'Unsaved changes'
              : savedAt
                ? `Saved · ${formatTime(savedAt)}`
                : 'Not saved yet'}
        </span>
        {slug && values.status === 'published' && !dirty && (
          <a href={`/blog/${slug}`} className="post-form__view">
            View post
          </a>
        )}
        <Button type="submit" variant="primary" loading={saving}>
          {values.status === 'published' ? 'Save & publish' : 'Save draft'}
        </Button>
      </div>

      {backup && (
        <div className="post-form__restore" role="alert">
          <span>
            We found unsaved changes from {formatTime(new Date(backup.savedAt))} in this browser.
          </span>
          <Button
            size="sm"
            onClick={() => {
              setValues({ ...EMPTY, ...backup.values });
              content.current = backup.content;
              setEditorKey((k) => k + 1);
              setDirty(true);
              setBackup(null);
            }}
          >
            Restore
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              localStorage.removeItem(backupKey);
              setBackup(null);
            }}
          >
            Discard
          </Button>
        </div>
      )}

      <div className="post-form__layout">
        <div className="post-form__main">
          <Field label="Title" error={errors.title}>
            <Input
              className="post-form__title"
              value={values.title}
              onChange={(e) => set('title', e.currentTarget.value)}
              placeholder="What did you work on?"
            />
          </Field>
          <Field
            label="Excerpt"
            hint="One or two sentences for the blog overview."
            error={errors.excerpt}
            optional
          >
            <Textarea
              rows={2}
              maxLength={300}
              value={values.excerpt}
              onChange={(e) => set('excerpt', e.currentTarget.value)}
            />
          </Field>
          <Suspense fallback={<Skeleton height="24rem" />}>
            <Editor
              key={editorKey}
              content={content.current}
              onChange={onEditorChange}
              title={values.title}
            />
          </Suspense>
        </div>

        <aside className="post-form__side" aria-label="Post settings">
          <section className="post-form__panel">
            <p className="field__label">Status</p>
            <SegmentedControl
              label="Status"
              value={values.status}
              onChange={(s) => setStatus(s as 'draft' | 'published')}
              items={[
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
              ]}
            />
            <Field
              label="Publication date"
              error={errors.publishedAt}
              optional={values.status === 'draft'}
            >
              <DateInput
                value={values.publishedAt}
                onChange={(e) => set('publishedAt', e.currentTarget.value)}
              />
            </Field>
          </section>

          <section className="post-form__panel">
            <p className="field__label" id="category-label">
              Category
            </p>
            <SegmentedControl
              label="Category"
              value={values.category}
              onChange={(c) => set('category', c as Category | '')}
              items={[
                { value: '', label: 'None' },
                ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
              ]}
            />
            <Combobox
              label="Tags"
              options={tags}
              value={values.tagIds}
              onChange={(ids) => set('tagIds', ids)}
              onCreate={createTag}
              placeholder="Add tags…"
              hint="Type a new name and press Enter to create it."
            />
          </section>

          <section className="post-form__panel">
            <p className="field__label">Author</p>
            <span className="post-form__person">
              <Avatar person={author} size="sm" decorative />
              {author.name}
            </span>
            <p className="field__label">Contributors</p>
            <div className="post-form__people" role="group" aria-label="Contributors">
              {people.map((p) => {
                const on = values.contributorIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="post-form__person-toggle"
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        'contributorIds',
                        on
                          ? values.contributorIds.filter((id) => id !== p.id)
                          : [...values.contributorIds, p.id],
                      )
                    }
                  >
                    <Avatar person={p} size="sm" decorative />
                    {p.name}
                  </button>
                );
              })}
              {people.length === 0 && <span className="meta">No other team members yet.</span>}
            </div>
          </section>

          <section className="post-form__panel">
            <p className="field__label">Cover image</p>
            {values.coverImage && (
              <img className="post-form__cover" src={values.coverImage.url} alt="" />
            )}
            <div className="post-form__row">
              <label className="btn btn--secondary btn--sm">
                {values.coverImage ? 'Replace' : 'Upload cover'}
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  hidden
                  onChange={(e) => void onCover(e.currentTarget.files?.[0])}
                  disabled={coverUpload !== null}
                />
              </label>
              {values.coverImage && (
                <Button size="sm" variant="ghost" onClick={() => set('coverImage', undefined)}>
                  Remove
                </Button>
              )}
            </div>
            {coverUpload && <UploadProgress {...coverUpload} />}
            <p className="meta">{IMAGE_HINT}</p>
            {values.coverImage && (
              <Field label="Cover alt text">
                <Input
                  value={values.coverImage.alt}
                  onChange={(e) =>
                    values.coverImage &&
                    set('coverImage', { ...values.coverImage, alt: e.currentTarget.value })
                  }
                />
              </Field>
            )}
          </section>

          <section className="post-form__panel">
            <p className="field__label">Downloads</p>
            {values.attachments.length > 0 && (
              <ul className="post-form__files">
                {values.attachments.map((a) => (
                  <li key={a.url} className="post-form__file">
                    <Icon name="file" className="post-form__file-icon" />
                    <a href={a.url} target="_blank" rel="noopener" className="post-form__file-name">
                      {a.name}
                    </a>
                    <span className="meta">{formatBytes(a.size)}</span>
                    <button
                      type="button"
                      className="post-form__file-remove"
                      aria-label={`Remove ${a.name}`}
                      title="Remove"
                      onClick={() =>
                        set(
                          'attachments',
                          values.attachments.filter((x) => x.url !== a.url),
                        )
                      }
                    >
                      <Icon name="x" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {values.attachments.length < MAX_POST_FILES && (
              <label className="btn btn--secondary btn--sm post-form__file-add">
                <Icon name="paperclip" />
                Attach PDF
                <input
                  type="file"
                  accept={DOCUMENT_ACCEPT}
                  hidden
                  onChange={(e) => {
                    void onDocument(e.currentTarget.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                  disabled={fileUpload !== null}
                />
              </label>
            )}
            {fileUpload && <UploadProgress {...fileUpload} />}
            <p className="meta">{DOCUMENT_HINT} · readers can download it from the post.</p>
          </section>

          <section className="post-form__panel">
            <Checkbox
              label="AI was used for this post"
              checked={values.aiUsed}
              onChange={(e) => set('aiUsed', e.currentTarget.checked)}
            />
            {values.aiUsed && (
              <Field label="How was AI used?" optional>
                <Textarea
                  rows={3}
                  value={values.aiNotes}
                  onChange={(e) => set('aiNotes', e.currentTarget.value)}
                />
              </Field>
            )}
          </section>

          <PostLinks postId={postId} me={me} names={names} entries={entries} tasks={linkTasks} />

          {postId && (
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              Delete post
            </Button>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this post?"
        message={`“${values.title || 'Untitled'}” will be removed for everyone. This can't be undone. Time logged on it and linked tasks are kept and unlinked, never deleted.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!postId) return;
          const { data, error } = await actions.posts.delete({ id: postId });
          if (error) {
            toast(error.message, 'error');
            return;
          }
          if (data.unlinkedEntries || data.unlinkedTasks) {
            toast(
              `Post deleted · ${data.unlinkedEntries} time entries and ${data.unlinkedTasks} tasks kept (unlinked)`,
            );
          }
          setDirty(false);
          try {
            localStorage.removeItem(backupKey);
          } catch {
            // ignore
          }
          window.location.assign('/blog/drafts');
        }}
      />
    </form>
  );
}
