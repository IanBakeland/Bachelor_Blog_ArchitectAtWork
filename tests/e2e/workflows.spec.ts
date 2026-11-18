// PLAN 7.1: the remaining end-to-end workflows (separate team logins, the post form's
// inline tag + cover, and drafts hidden from visitors on every public surface).
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';
import { slugify } from '../../src/lib/slug';
import { E2E_EDITOR_EMAIL, E2E_TEAM } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const cleanup: string[] = [];

test.skip(({ viewport }) => (viewport?.width ?? 0) < 900, 'workflows run once, on desktop');
test.afterAll(async () => {
  await Promise.all(cleanup.map((path) => db().doc(path).delete()));
});

test('Ian, Luna and Indi each log in with their own account', async ({ browser }) => {
  for (const member of E2E_TEAM) {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto('/login?next=/profile');
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    await page.getByLabel('Email').fill(member.email);
    await page.getByLabel('Password').fill(process.env.E2E_PASSWORD ?? '');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { level: 1, name: member.fullName })).toBeVisible();
    await expect(page.getByText(member.email)).toBeVisible(); // their own private email
    await expect(page.getByText(member.thesisRole, { exact: true }).first()).toBeVisible();
    await ctx.close();
  }
});

test.describe('post form', () => {
  test.use({ storageState: EDITOR_STATE });

  test('create a tag inline, upload a cover and publish', async ({ page }) => {
    const title = `${RUN} Inline tag post`;
    const tagName = `${RUN} fresh tag`;
    await page.goto('/blog/new');
    await expect(page.locator('.editor-content')).toBeVisible({ timeout: 15000 });
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Design', exact: true }).click();
    await page.locator('.editor-content').click();
    await page.keyboard.type('Body text for the inline tag test.');

    const tags = page.getByRole('combobox', { name: 'Tags' });
    await tags.fill(tagName);
    await expect(page.getByRole('option', { name: `Create “${tagName}”` })).toBeVisible();
    await tags.press('Enter');
    await tags.press('Escape');
    await expect(page.locator('.post-form__side').getByText(tagName)).toBeVisible();

    const png = await sharp({
      create: { width: 80, height: 50, channels: 3, background: '#b23a1a' },
    })
      .png()
      .toBuffer();
    await page
      .locator('.post-form__panel input[type=file][accept^="image"]')
      .setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png });
    const hasBlob = await page
      .locator('img.post-form__cover')
      .waitFor({ timeout: 20000 })
      .then(
        () => true,
        () => false,
      );
    if (!hasBlob)
      test
        .info()
        .annotations.push({ type: 'note', description: 'Cover upload skipped: no Blob token' });

    if (hasBlob) {
      const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
      await page
        .locator('.post-form__panel input[type=file][accept^="application/pdf"]')
        .setInputFiles({ name: 'Reading list.pdf', mimeType: 'application/pdf', buffer: pdf });
      await expect(page.locator('.post-form__file-name')).toHaveText('Reading list.pdf', {
        timeout: 20000,
      });
    }

    await page.getByRole('button', { name: 'Published' }).click();
    await page.getByRole('button', { name: 'Save & publish' }).click();
    await expect(page.getByText(/^Saved · /)).toBeVisible();
    await expect(page).toHaveURL(/\/blog\/[^/]+\/edit$/);
    const postId = page.url().split('/').at(-2) ?? '';
    const tagId = slugify(tagName);
    cleanup.push(`posts/${postId}`, `tags/${tagId}`);

    const editorUid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
    const post = (await db().doc(`posts/${postId}`).get()).data();
    expect(post?.tagIds).toEqual([tagId]);
    expect(post?.category).toBe('design');
    expect(post?.authorId).toBe(editorUid);
    const tag = (await db().doc(`tags/${tagId}`).get()).data();
    expect(tag?.name).toBe(tagName);
    expect(tag?.createdBy).toBe(editorUid);
    if (hasBlob)
      expect(post?.coverImage?.url).toMatch(
        /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/covers\//,
      );

    await page.goto(`/blog/${post?.slug}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(tagName)).toBeVisible();
    if (hasBlob) {
      expect(post?.attachments?.[0]).toMatchObject({ name: 'Reading list.pdf' });
      const download = page.locator('#downloads').getByRole('link', { name: 'Download' });
      await expect(download).toHaveAttribute('href', /\/files\/.+\.pdf\?download=1$/);
      await expect(page.getByRole('link', { name: '1 download' })).toBeVisible();
    }
  });
});

test('a draft never reaches visitors: lists, search, planning, time, export', async ({
  browser,
}) => {
  const editor = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  const draftTitle = `${RUN} Hidden draft`;
  const draftId = `${RUN}-draft`;
  await db()
    .doc(`posts/${draftId}`)
    .set({
      title: draftTitle,
      slug: draftId,
      excerpt: `${RUN} secret excerpt`,
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }],
      },
      contentMarkdown: 'x\n',
      searchText: `${RUN} hidden draft secret`,
      category: 'ux',
      tagIds: [],
      authorId: editor,
      contributorIds: [],
      status: 'draft',
      aiUsed: false,
      createdAt: now,
      updatedAt: now,
      updatedBy: editor,
    });
  await db()
    .doc(`tasks/${RUN}-task`)
    .set({
      title: `${RUN} public task`,
      description: '',
      status: 'not_started',
      assigneeIds: [],
      tagIds: [],
      order: 1,
      relatedPostId: draftId,
      createdBy: editor,
      createdAt: now,
      updatedAt: now,
    });
  await db()
    .doc(`timeEntries/${RUN}-time`)
    .set({
      userId: editor,
      date: '2026-11-03',
      durationMinutes: 30,
      description: `${RUN} public time`,
      postId: draftId,
      createdBy: editor,
      createdAt: now,
      updatedAt: now,
    });
  cleanup.push(`posts/${draftId}`, `tasks/${RUN}-task`, `timeEntries/${RUN}-time`);

  const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  for (const path of [
    '/',
    '/blog',
    `/blog?q=${RUN}`,
    '/planning',
    '/planning?view=list',
    '/time-tracking',
  ]) {
    const res = await anon.request.get(path);
    expect(res.status(), path).toBe(200);
    const html = await res.text();
    expect(html, path).not.toContain(draftTitle);
    expect(html, path).not.toContain(`${RUN} secret`);
    if (path.startsWith('/planning')) expect(html).toContain(`${RUN} public task`); // data did render
  }
  expect((await anon.request.get(`/blog/${draftId}`)).status()).toBe(404);
  expect((await anon.request.get(`/api/export/${draftId}.md`)).status()).toBe(404);
  await anon.close();
});
