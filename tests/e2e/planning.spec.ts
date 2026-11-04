import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // unique per worker
const ready = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0);
const column = (page: Page, status: string) => page.locator(`[data-column="${status}"]`);
// Cards inside columns only (the drag overlay renders a temporary copy).
const card = (page: Page, title: string) =>
  page.locator('.board__column .task-card', { hasText: title });

/** Pointer drag in small steps so dnd-kit's sensor activates and tracks the target. */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('missing box');
  await page.mouse.move(a.x + a.width / 2, a.y + 12);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + 40, { steps: 12 });
  await page.mouse.move(b.x + b.width / 2, b.y + 44, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('.task-card-overlay')).toHaveCount(0); // drop animation finished
}

test.describe.configure({ mode: 'serial' });

test.afterAll(async () => {
  const snap = await db().collection('tasks').get();
  await Promise.all(
    snap.docs.filter((d) => String(d.get('title')).startsWith(RUN)).map((d) => d.ref.delete()),
  );
  const entries = await db()
    .collection('timeEntries')
    .where('description', '==', `${RUN} logged`)
    .get();
  await Promise.all(entries.docs.map((d) => d.ref.delete()));
});

test.describe('as editor', () => {
  test.use({ storageState: EDITOR_STATE });
  test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 900,
    'board interactions are checked on desktop',
  );

  test('create a task with all fields, then edit it', async ({ page }) => {
    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await page.getByRole('button', { name: 'New task' }).click();
    const dialog = page.getByRole('dialog', { name: 'New task' });
    await dialog.getByLabel('Title').fill(`${RUN} Desk research`);
    await dialog.getByLabel('Description').fill('Kortrijk Xpo and reference installations');
    await dialog.getByRole('button', { name: 'E2E Editor' }).click();
    await dialog
      .getByRole('group', { name: 'Category' })
      .getByRole('button', { name: 'UX' })
      .click();
    const tags = dialog.getByRole('combobox', { name: 'Tags' });
    await tags.fill(`${RUN} research`);
    await tags.press('Enter'); // creates the tag inline
    await expect(dialog.getByRole('button', { name: `Remove ${RUN} research` })).toBeVisible(); // created
    await tags.press('Escape');
    await dialog.getByLabel('Due date').fill('2026-11-20');
    await dialog.getByRole('group', { name: 'Estimate' }).getByLabel('Hours').fill('3');
    await dialog.getByRole('button', { name: 'Create task' }).click();
    await expect(dialog).toBeHidden();

    const created = card(page, `${RUN} Desk research`);
    await expect(
      column(page, 'not_started').locator('.task-card', { hasText: `${RUN} Desk research` }),
    ).toBeVisible();
    await expect(created).toContainText(`${RUN} research`);
    await expect(created).toContainText('20 Nov');
    await expect(created).toContainText('0m / 3h');

    await created.getByRole('button', { name: `${RUN} Desk research` }).click();
    const edit = page.getByRole('dialog', { name: 'Edit task' });
    await edit.getByLabel('Title').fill(`${RUN} Desk research A@W`);
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden(); // saved
    await page.reload();
    await ready(page);
    await expect(card(page, `${RUN} Desk research A@W`)).toBeVisible();
    const stored = (
      await db().collection('tasks').where('title', '==', `${RUN} Desk research A@W`).get()
    ).docs[0];
    expect(stored?.get('category')).toBe('ux');
    expect(stored?.get('estimatedMinutes')).toBe(180);
    expect(stored?.get('dueDate')).toBe('2026-11-20');
    expect(stored?.get('assigneeIds')).toHaveLength(1);
  });

  test('drag Not started → In progress → Done; status persists after reload', async ({ page }) => {
    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await drag(page, card(page, `${RUN} Desk research A@W`), column(page, 'in_progress'));
    await expect(column(page, 'in_progress').locator('.task-card', { hasText: RUN })).toHaveCount(
      1,
    );
    await drag(page, card(page, `${RUN} Desk research A@W`), column(page, 'done'));
    await expect(column(page, 'done').locator('.task-card', { hasText: RUN })).toHaveCount(1);
    await expect
      .poll(async () =>
        (
          await db().collection('tasks').where('title', '==', `${RUN} Desk research A@W`).get()
        ).docs[0]?.get('status'),
      )
      .toBe('done');
    await page.reload();
    await ready(page);
    await expect(column(page, 'done').locator('.task-card', { hasText: RUN })).toHaveCount(1);
  });

  test('keyboard drag and inline quick add', async ({ page }) => {
    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await column(page, 'not_started').getByRole('button', { name: '+ Add task' }).click();
    await page.getByLabel('New task title').fill(`${RUN} Storyboard`);
    await page.getByLabel('New task title').press('Enter');
    await expect(
      column(page, 'not_started').locator('.task-card', { hasText: `${RUN} Storyboard` }),
    ).toBeVisible();

    await card(page, `${RUN} Storyboard`).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.task-card-overlay')).toHaveCount(1); // picked up
    // dnd-kit measures columns one frame after pick-up; an arrow press before that is ignored.
    const moved = column(page, 'in_progress').locator('.task-card', {
      hasText: `${RUN} Storyboard`,
    });
    await expect(async () => {
      if (!(await moved.count())) await page.keyboard.press('ArrowRight');
      await expect(moved).toHaveCount(1, { timeout: 500 });
    }).toPass({ timeout: 5000 });
    await page.keyboard.press('Space');
    await expect(
      column(page, 'in_progress').locator('.task-card', { hasText: `${RUN} Storyboard` }),
    ).toBeVisible();
    await expect
      .poll(async () =>
        (
          await db().collection('tasks').where('title', '==', `${RUN} Storyboard`).get()
        ).docs[0]?.get('status'),
      )
      .toBe('in_progress');
  });

  test('filters work in board, list and calendar and live in the URL', async ({ page }) => {
    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await expect(page.locator('.task-card', { hasText: RUN })).toHaveCount(2);
    await page.getByRole('group', { name: 'Filters' }).getByRole('button', { name: 'UX' }).click();
    await expect(page.locator('.task-card', { hasText: RUN })).toHaveCount(1);
    await expect(page).toHaveURL(/cat=ux/);
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.locator('.task-table tbody tr')).toHaveCount(1);
    await expect(page).toHaveURL(/view=list/);
    await page.getByRole('button', { name: 'Calendar', exact: true }).click();
    await expect(page).toHaveURL(/view=calendar/);
    await page.getByRole('button', { name: 'My tasks' }).click();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.locator('.task-table tbody tr')).toHaveCount(1); // the UX task is assigned to me
    await page.getByRole('button', { name: /Clear filters/ }).click(); // also clears the search
    await expect(page.locator('.task-table tbody tr', { hasText: RUN })).toHaveCount(2);
    await expect(page).toHaveURL(/view=list$/);
  });

  test('delete with confirmation keeps the logged time (unlinked)', async ({ page }) => {
    const task = (await db().collection('tasks').where('title', '==', `${RUN} Storyboard`).get())
      .docs[0];
    const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
    const now = FieldValue.serverTimestamp();
    const entry = await db()
      .collection('timeEntries')
      .add({
        userId: uid,
        date: '2020-04-01',
        durationMinutes: 50,
        description: `${RUN} logged`,
        taskId: task?.id,
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      });

    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await expect(card(page, `${RUN} Storyboard`)).toContainText('50m');
    await card(page, `${RUN} Storyboard`)
      .getByRole('button', { name: `${RUN} Storyboard` })
      .click();
    await page
      .getByRole('dialog', { name: 'Edit task' })
      .getByRole('button', { name: 'Delete' })
      .click();
    const confirm = page.getByRole('dialog', { name: 'Delete this task?' });
    await expect(confirm).toContainText('50m logged on it stays in the totals');
    await confirm.getByRole('button', { name: 'Delete task' }).click();
    await expect(card(page, `${RUN} Storyboard`)).toHaveCount(0);

    const kept = await entry.get();
    expect(kept.exists).toBe(true);
    expect(kept.get('taskId')).toBeUndefined();
    expect(kept.get('durationMinutes')).toBe(50);
  });
});

test.describe('visitors', () => {
  test('see tasks read-only: no drag and drop, no edit controls', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'uses the tasks created by the desktop run');
    await page.goto(`/planning?q=${RUN}`);
    await ready(page);
    await expect(page.locator('.task-card', { hasText: RUN })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '+ Add task' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'My tasks' })).toHaveCount(0);
    await expect(page.locator('[aria-roledescription="sortable"]')).toHaveCount(0);
    await expect(page.locator('.task-card button.task-card__title')).toHaveCount(0);
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.locator('.task-table select')).toHaveCount(0);
  });

  test('cannot call the task actions', async ({ request }) => {
    const task = {
      title: 'x',
      description: '',
      status: 'not_started',
      assigneeIds: [],
      tagIds: [],
    };
    expect((await request.post('/_actions/tasks.create', { data: task })).status()).toBe(401);
    expect(
      (await request.post('/_actions/tasks.update', { data: { id: 'x', task } })).status(),
    ).toBe(401);
    expect(
      (
        await request.post('/_actions/tasks.move', { data: { id: 'x', status: 'done', order: 1 } })
      ).status(),
    ).toBe(401);
    expect((await request.post('/_actions/tasks.delete', { data: { id: 'x' } })).status()).toBe(
      401,
    );
  });
});
