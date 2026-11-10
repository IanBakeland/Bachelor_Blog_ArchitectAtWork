import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { expect, test, type Page } from '@playwright/test';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // unique per worker
const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
const paths: string[] = [];

/** What the homepage should show, straight from Firestore. */
async function expected() {
  const [entries, posts, tasks] = await Promise.all([
    db().collection('timeEntries').get(),
    db().collection('posts').where('status', '==', 'published').count().get(),
    db().collection('tasks').get(),
  ]);
  const minutes = entries.docs.reduce((s, d) => s + Number(d.get('durationMinutes')), 0);
  return {
    hours: `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`,
    posts: String(posts.data().count),
    done: String(tasks.docs.filter((d) => d.get('status') === 'done').length),
    inProgress: String(tasks.docs.filter((d) => d.get('status') === 'in_progress').length),
  };
}

async function shown(page: Page) {
  await page.goto('/');
  const text = async (stat: string) =>
    (await page.locator(`[data-stat="${stat}"]`).innerText()).replace(/\s+/g, ' ').trim();
  return {
    hours: await text('hours'),
    posts: await text('posts'),
    done: await text('done'),
    inProgress: await text('in-progress'),
  };
}

test.beforeAll(async () => {
  const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  const set = async (path: string, data: Record<string, unknown>) => {
    paths.push(path);
    await db().doc(path).set(data);
  };
  const post = (status: string) => ({
    title: `${RUN} ${status}`,
    slug: `${RUN}-${status}`,
    excerpt: '',
    content: doc,
    contentMarkdown: '',
    searchText: '',
    category: 'ux',
    tagIds: [],
    authorId: uid,
    contributorIds: [],
    status,
    aiUsed: false,
    ...(status === 'published' ? { publishedAt: Timestamp.now() } : {}),
    createdAt: now,
    updatedAt: now,
    updatedBy: uid,
  });
  await set(`posts/${RUN}-published`, post('published'));
  await set(`posts/${RUN}-draft`, post('draft')); // must NOT be counted
  for (const [i, status] of ['done', 'done', 'in_progress', 'not_started'].entries()) {
    await set(`tasks/${RUN}-${i}`, {
      title: `${RUN} ${i}`,
      description: '',
      status,
      assigneeIds: [],
      tagIds: [],
      order: i,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  await set(`timeEntries/${RUN}-a`, {
    userId: uid,
    date: '2026-11-02',
    durationMinutes: 95,
    description: '',
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  });
  await set(`timeEntries/${RUN}-b`, {
    userId: uid,
    date: '2026-11-03',
    durationMinutes: 40,
    description: '',
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  });
});

test.afterAll(async () => {
  await Promise.all(paths.map((p) => db().doc(p).delete()));
});

test('progress numbers match the database (drafts excluded)', async ({ page }) => {
  // Other test files change data in parallel, so compare against a fresh read until both agree.
  await expect
    .poll(async () => JSON.stringify(await shown(page)) === JSON.stringify(await expected()), {
      timeout: 15000,
    })
    .toBe(true);
  const numbers = await shown(page);
  expect(Number(numbers.done)).toBeGreaterThanOrEqual(2);
  expect(Number(numbers.inProgress)).toBeGreaterThanOrEqual(1);
});

test('the newest published post is listed, drafts are not', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.post-card__title', { hasText: `${RUN} published` })).toBeVisible();
  await expect(page.getByText(`${RUN} draft`)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Read the latest post' })).toHaveAttribute(
    'href',
    /^\/blog\/./,
  );
  await expect(page.getByRole('link', { name: 'See our progress' })).toHaveAttribute(
    'href',
    '#about',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('each progress number links to its page; team comes before recent posts', async ({ page }) => {
  await page.goto('/');
  const tile = (name: RegExp) => page.getByTestId('progress').getByRole('link', { name });
  await expect(tile(/^Hours logged/)).toHaveAttribute('href', '/time-tracking?range=all');
  await expect(tile(/^Published posts/)).toHaveAttribute('href', '/blog');
  await expect(tile(/^Tasks done/)).toHaveAttribute('href', '/planning?status=done');
  await expect(tile(/^Tasks in progress/)).toHaveAttribute('href', '/planning?status=in_progress');
  const headings = await page.locator('h2').allInnerTexts();
  expect(headings.indexOf('Team')).toBeLessThan(headings.indexOf('Recent posts'));

  await tile(/^Tasks done/).click();
  await expect(page).toHaveURL(/\/planning\?status=done$/);
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
