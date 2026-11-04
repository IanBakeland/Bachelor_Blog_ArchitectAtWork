import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { expect, test, type Page } from '@playwright/test';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL, E2E_LOGOUT_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // unique per worker // unique word so other data never matches
const doc = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'body' }] }],
};

const seeds = (editor: string, other: string) => [
  {
    id: `${RUN}-1`,
    title: `${RUN} Stakeholders`,
    category: 'ux',
    tags: [`${RUN}-a`, `${RUN}-b`],
    author: editor,
    contributors: [],
    day: '2026-10-28',
    text: `${RUN} stakeholder rings`,
  },
  {
    id: `${RUN}-2`,
    title: `${RUN} Journey`,
    category: 'ux',
    tags: [`${RUN}-a`],
    author: other,
    contributors: [editor],
    day: '2026-10-29',
    text: `${RUN} persona journey`,
  },
  {
    id: `${RUN}-3`,
    title: `${RUN} Prototype`,
    category: 'development',
    tags: [`${RUN}-a`],
    author: editor,
    contributors: [],
    day: '2026-10-30',
    text: `${RUN} pinch gesture`,
  },
  {
    id: `${RUN}-4`,
    title: `${RUN} Moodboard`,
    category: 'design',
    tags: [],
    author: other,
    contributors: [],
    day: '2026-11-02',
    text: `${RUN} black box`,
  },
];

test.beforeAll(async () => {
  const auth = getAuth(app());
  const editor = (await auth.getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const other = (await auth.getUserByEmail(E2E_LOGOUT_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  for (const t of ['a', 'b']) {
    await db()
      .doc(`tags/${RUN}-${t}`)
      .set({
        name: `${RUN} tag ${t}`,
        slug: `${RUN}-${t}`,
        color: 'sky',
        createdBy: editor,
        createdAt: now,
      });
  }
  for (const s of seeds(editor, other)) {
    await db()
      .doc(`posts/${s.id}`)
      .set({
        title: s.title,
        slug: s.id,
        excerpt: '',
        content: doc,
        contentMarkdown: 'body',
        searchText: s.text.toLowerCase(),
        category: s.category,
        tagIds: s.tags,
        authorId: s.author,
        contributorIds: s.contributors,
        status: 'published',
        publishedAt: Timestamp.fromDate(new Date(`${s.day}T12:00:00Z`)),
        aiUsed: false,
        createdAt: now,
        updatedAt: now,
        updatedBy: s.author,
      });
  }
  // A draft with the same word must never show up.
  await db()
    .doc(`posts/${RUN}-draft`)
    .set({
      ...seeds(editor, other)[0],
      title: `${RUN} Secret draft`,
      slug: `${RUN}-draft`,
      status: 'draft',
      searchText: RUN,
      createdAt: now,
      updatedAt: now,
    });
});

test.afterAll(async () => {
  for (const id of [1, 2, 3, 4]
    .map((n) => `posts/${RUN}-${n}`)
    .concat(`posts/${RUN}-draft`, `tags/${RUN}-a`, `tags/${RUN}-b`))
    await db().doc(id).delete();
});

const count = (page: Page) => page.locator('.explorer__count strong');

test('filters combine, chips remove, and the URL can be shared', async ({ page, browser }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 900, 'checked on desktop');
  await page.goto('/blog');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);

  await page.getByLabel('Search posts').fill(RUN);
  await expect(count(page)).toHaveText('4'); // the draft is not included
  await expect(page.getByText(`${RUN} Secret draft`)).toHaveCount(0);

  await page.getByRole('button', { name: 'UX', exact: true }).click();
  await expect(count(page)).toHaveText('2');

  const tags = page.getByRole('combobox', { name: 'Tags' });
  await tags.fill(`${RUN} tag b`);
  await tags.press('Enter');
  await tags.press('Escape'); // close the list so it doesn't cover the chips
  await expect(count(page)).toHaveText('1');

  await page.getByRole('button', { name: 'Remove filter ' + `#${RUN} tag b` }).click();
  await expect(count(page)).toHaveText('2');

  await page.getByRole('button', { name: 'E2E Editor' }).click(); // author or contributor
  await expect(count(page)).toHaveText('2');
  await page.getByLabel('Search posts').fill(`${RUN} persona`);
  await expect(count(page)).toHaveText('1');
  await expect(page.locator('.post-card__title')).toHaveText(`${RUN} Journey`); // gallery is the default

  await expect(page).toHaveURL(/cat=ux/);
  const shared = page.url();
  const fresh = await browser.newPage();
  await fresh.goto(shared);
  await expect(fresh.locator('.explorer__count strong')).toHaveText('1');
  await expect(fresh.locator('.post-card__title')).toHaveText(`${RUN} Journey`);
  await fresh.close();

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page).toHaveURL(/\/blog$/);
});

test('gallery by default, list as the alternative, and the "no match" state', async ({ page }) => {
  await page.goto(`/blog?q=${RUN}`);
  await expect(page.locator('.post-card')).toHaveCount(4);
  await expect(page.locator('.post-grid__featured')).toHaveCount(1); // newest post shown large
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page).toHaveURL(/view=list/);
  await expect(page.locator('.post-row')).toHaveCount(4);
  await page.goto(`/blog?q=${RUN}&cat=design&tag=${RUN}-a`);
  await expect(page.getByText('No posts match')).toBeVisible();
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0); // hydrated, so the click works
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('.explorer__count strong')).not.toHaveText('0');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBe(0);
});

test('date range filter (from/to are inclusive) with a removable chip', async ({ page }) => {
  await page.goto(`/blog?q=${RUN}&from=2026-10-29&to=2026-10-30`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await expect(count(page)).toHaveText('2'); // Journey (29 Oct) + Prototype (30 Oct)
  await page.getByRole('button', { name: /^Remove filter From / }).click();
  await expect(count(page)).toHaveText('3'); // + Stakeholders (28 Oct)
  await expect(page).not.toHaveURL(/from=/);
});
