import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { expect, test } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { toMarkdown } from '../../src/lib/content/markdown';
import { toSearchText } from '../../src/lib/content/search-text';
import { initAdmin } from '../../src/lib/server/admin-init';
import { fullPost } from '../fixtures/full-post';
import { E2E_EDITOR_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
// One fixture per project (desktop / mobile run in parallel and must not share documents).
let ID = '';
let SLUG = '';
let TAG = '';
const docs = () => [
  `posts/${ID}`,
  `timeEntries/${ID}-1`,
  `timeEntries/${ID}-2`,
  `tasks/${ID}-task`,
  `tags/${TAG}`,
];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  const project = test.info().project.name;
  ID = `e2e-full-post-${project}`;
  SLUG = `e2e-full-feature-post-${project}`;
  TAG = `e2e-pitch-${project}`;
  const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  await db()
    .doc(`tags/${TAG}`)
    .set({ name: 'E2E Pitch', slug: TAG, color: 'sand', createdBy: uid, createdAt: now });
  await db()
    .doc(`posts/${ID}`)
    .set({
      title: 'Full feature post (e2e)',
      slug: SLUG,
      excerpt: 'Every block the editor supports, rendered for visitors.',
      content: fullPost,
      contentMarkdown: toMarkdown(fullPost),
      searchText: toSearchText(fullPost, 'Full feature post (e2e)'),
      category: 'design',
      tagIds: [TAG],
      authorId: uid,
      contributorIds: [],
      status: 'published',
      publishedAt: Timestamp.fromDate(new Date('2026-10-28T12:00:00Z')),
      aiUsed: true,
      aiNotes: 'Claude helped structure the stakeholder map.',
      createdAt: now,
      updatedAt: now,
      updatedBy: uid,
    });
  await db().doc(`timeEntries/${ID}-1`).set({
    userId: uid,
    date: '2026-10-28',
    durationMinutes: 90,
    description: 'Mapping',
    postId: ID,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  });
  await db().doc(`timeEntries/${ID}-2`).set({
    userId: uid,
    date: '2026-10-29',
    durationMinutes: 45,
    description: 'Writing',
    postId: ID,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  });
  await db()
    .doc(`tasks/${ID}-task`)
    .set({
      title: 'Send questions to client',
      description: '',
      status: 'in_progress',
      assigneeIds: [uid],
      tagIds: [],
      order: 1,
      relatedPostId: ID,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
});

test.afterAll(async () => {
  for (const path of docs()) {
    await db().doc(path).delete();
  }
});

test('visitors see the full post with metadata, time and tasks, but no edit controls', async ({
  page,
}, info) => {
  await page.goto(`/blog/${SLUG}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Full feature post (e2e)' }),
  ).toBeVisible();
  await expect(page.locator('.category-badge')).toHaveText('Design');
  await expect(page.locator('.post-head .tag-chip')).toHaveText('E2E Pitch');
  await expect(page.locator('.facts time')).toHaveText('28 Oct 2026');
  await expect(page.getByText('2h 15m logged')).toBeVisible();
  await expect(page.getByText('AI used', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Claude helped structure the stakeholder map.')).toBeVisible();
  const body = page.locator('.prose.body');
  await expect(body.locator('pre .hljs-keyword')).toHaveCount(1);
  await expect(body.locator('table th')).toHaveCount(2);
  await expect(body.locator('input[type=checkbox][disabled]')).toHaveCount(2);
  await expect(body.locator('figure figcaption')).toHaveText('Three rings of stakeholders');
  await expect(page.locator('.entries tbody tr')).toHaveCount(2);
  // Names resolve even for inactive members (the e2e author is inactive on purpose).
  await expect(page.locator('.byline')).toContainText('E2E Editor');
  await expect(page.locator('.entries tbody tr').first().locator('td').nth(1)).toHaveText('E2E');
  await expect(page.locator('.tasks li')).toContainText('Send questions to client');
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBe(0);
  await page.screenshot({
    path: `docs/screenshots/post-${info.project.name === 'mobile' ? 390 : 1440}.png`,
    fullPage: true,
  });
});

test('Markdown export downloads with front matter', async ({ request }) => {
  const res = await request.get(`/api/export/${ID}.md`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/markdown');
  expect(res.headers()['content-disposition']).toBe(`attachment; filename="${SLUG}.md"`);
  const md = await res.text();
  expect(
    md.startsWith('---\ntitle: "Full feature post (e2e)"\ndate: 2026-10-28\ncategory: design\n'),
  ).toBe(true);
  expect(md).toContain('tags: ["E2E Pitch"]');
  expect(md).toContain('# Full feature post (e2e)\n\n# Stakeholder analysis');
  expect(md).toContain('- [x] Send questions');
});

test.describe('as editor', () => {
  test.use({ storageState: EDITOR_STATE });

  test('editors get Edit, Export and Delete', async ({ page }) => {
    await page.goto(`/blog/${SLUG}`);
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `/blog/${ID}/edit`,
    );
    await expect(page.getByRole('link', { name: 'Export .md' })).toHaveAttribute(
      'href',
      `/api/export/${ID}.md`,
    );
    await expect(page.getByRole('button', { name: 'Delete' })).toBeVisible();
  });
});

test('drafts: 404 page and no export for visitors', async ({ request }) => {
  await db().doc(`posts/${ID}`).update({ status: 'draft' });
  try {
    expect((await request.get(`/blog/${SLUG}`)).status()).toBe(404);
    expect((await request.get(`/api/export/${ID}.md`)).status()).toBe(404);
  } finally {
    await db().doc(`posts/${ID}`).update({ status: 'published' });
  }
});
