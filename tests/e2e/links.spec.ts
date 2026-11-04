import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { expect, test, type Page } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const POST = `${RUN}-post`;
const ready = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0);

test.describe.configure({ mode: 'serial' });
test.use({ storageState: EDITOR_STATE });
test.skip(
  ({ viewport }) => (viewport?.width ?? 0) < 900,
  'cross-linking flow is checked on desktop',
);

test.beforeAll(async () => {
  const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  await db()
    .doc(`posts/${POST}`)
    .set({
      title: `${RUN} Linked post`,
      slug: POST,
      excerpt: '',
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      contentMarkdown: '',
      searchText: '',
      category: 'ux',
      tagIds: [],
      authorId: uid,
      contributorIds: [],
      status: 'published',
      publishedAt: Timestamp.now(),
      aiUsed: false,
      createdAt: now,
      updatedAt: now,
      updatedBy: uid,
    });
  await db()
    .doc(`tasks/${RUN}-existing`)
    .set({
      title: `${RUN} existing task`,
      description: '',
      status: 'in_progress',
      assigneeIds: [uid],
      tagIds: [],
      order: 1,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
});

test.afterAll(async () => {
  const [tasks, entries] = await Promise.all([
    db().collection('tasks').get(),
    db().collection('timeEntries').get(),
  ]);
  await Promise.all([
    ...tasks.docs.filter((d) => String(d.get('title')).startsWith(RUN)).map((d) => d.ref.delete()),
    ...entries.docs
      .filter((d) => String(d.get('description')).startsWith(RUN))
      .map((d) => d.ref.delete()),
    db().doc(`posts/${POST}`).delete(),
  ]);
});

test('post editor: link and create tasks, log time on the post', async ({ page }) => {
  await page.goto(`/blog/${POST}/edit`);
  await ready(page);
  await expect(page.locator('.editor-content')).toBeVisible({ timeout: 15000 });

  const link = page.getByRole('combobox', { name: 'Link an existing task' });
  await link.fill(`${RUN} existing`);
  await link.press('Enter');
  const tasksPanel = page
    .getByRole('region', { name: 'Tasks' })
    .or(page.locator('section', { has: page.locator('#tasks-panel') }));
  await expect(tasksPanel.getByText(`${RUN} existing task`)).toBeVisible();

  await page.getByLabel('New task for this post').fill(`${RUN} new task`);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(tasksPanel.getByText(`${RUN} new task`)).toBeVisible();

  await page.getByRole('button', { name: 'Log time on this post' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log time' });
  await expect(dialog.getByLabel('Hours')).toBeFocused();
  await page.keyboard.type('1');
  await dialog.getByLabel('What did you do?').fill(`${RUN} post work`);
  await page.keyboard.press('Enter');
  await expect(page.locator('#time-panel')).toContainText('1h');

  const tasks = await db().collection('tasks').where('relatedPostId', '==', POST).get();
  expect(tasks.docs.map((d) => d.get('title')).sort()).toEqual([
    `${RUN} existing task`,
    `${RUN} new task`,
  ]);
  const entry = (
    await db().collection('timeEntries').where('description', '==', `${RUN} post work`).get()
  ).docs[0];
  expect(entry?.get('postId')).toBe(POST);
  expect(entry?.get('category')).toBe('ux'); // defaulted from the post
});

test('post page shows linked tasks and time; task card links back', async ({ page }) => {
  await page.goto(`/blog/${POST}`);
  await expect(page.locator('.tasks li')).toHaveCount(2);
  await expect(page.locator('.entries tbody tr')).toContainText([`${RUN} post work`]);
  await expect(page.getByText('1h logged')).toBeVisible();

  await page.goto(`/planning?q=${RUN}`);
  await ready(page);
  const card = page.locator('.board__column .task-card', { hasText: `${RUN} existing task` });
  await expect(card.getByRole('link', { name: `${RUN} Linked post` })).toHaveAttribute(
    'href',
    `/blog/${POST}`,
  );
});

test('task dialog lists time logged on the task', async ({ page }) => {
  await page.goto(`/planning?q=${RUN}`);
  await ready(page);
  await page
    .locator('.board__column .task-card')
    .getByRole('button', { name: `${RUN} existing task` })
    .click();
  const taskDialog = page.getByRole('dialog', { name: 'Edit task' });
  await taskDialog.getByRole('button', { name: 'Log time' }).click();
  const log = page.getByRole('dialog', { name: 'Log time' });
  await expect(log.getByLabel('Hours')).toBeFocused();
  await page.keyboard.type('2');
  await log.getByLabel('What did you do?').fill(`${RUN} task work`);
  await page.keyboard.press('Enter');
  await expect(log).toBeHidden();
  const entry = (
    await db().collection('timeEntries').where('description', '==', `${RUN} task work`).get()
  ).docs[0];
  expect(entry?.get('taskId')).toBe(`${RUN}-existing`);
  await page.reload();
  await ready(page);
  await page
    .locator('.board__column .task-card')
    .getByRole('button', { name: `${RUN} existing task` })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Edit task' }).locator('.task-dialog__entries'),
  ).toContainText(`${RUN} task work`);
});

test('deleting the post keeps its time and tasks, unlinked', async ({ page }) => {
  await page.goto(`/blog/${POST}/edit`);
  await ready(page);
  await expect(page.locator('.editor-content')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Delete post' }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete this post?' });
  await expect(confirm).toContainText('kept and unlinked, never deleted');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/blog\/drafts$/);

  expect((await db().doc(`posts/${POST}`).get()).exists).toBe(false);
  const entry = (
    await db().collection('timeEntries').where('description', '==', `${RUN} post work`).get()
  ).docs[0];
  expect(entry?.exists).toBe(true);
  expect(entry?.get('postId')).toBeUndefined();
  expect(entry?.get('durationMinutes')).toBe(60);
  const tasks = await db().collection('tasks').get();
  const ours = tasks.docs.filter((d) => String(d.get('title')).startsWith(RUN));
  expect(ours).toHaveLength(2);
  expect(ours.every((d) => d.get('relatedPostId') === undefined)).toBe(true);
});
