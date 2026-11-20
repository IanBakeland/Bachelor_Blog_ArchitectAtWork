import { getFirestore } from 'firebase-admin/firestore';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';

const db = () => getFirestore(initAdmin({ projectId: 'architect-at-work', useEmulators: true }));
const title = `E2E post ${Date.now()}`;
let postId = '';

/** Editor HTML without selection/focus/placeholder decorations. */
async function editorHtml(page: Page) {
  const html = await page.locator('.editor-content').innerHTML();
  return html
    .replace(/\s(class|data-placeholder|contenteditable|draggable|style)="[^"]*"/g, '')
    .replace(/<p><\/p>$/, '');
}

async function ready(page: Page) {
  await expect(page.locator('vite-error-overlay')).toHaveCount(0);
  await expect(page.locator('.editor-content')).toBeVisible({ timeout: 15000 });
}

test.describe.configure({ mode: 'serial' });

test.afterAll(async () => {
  if (postId) await db().doc(`posts/${postId}`).delete(); // don't leave test posts behind
});

test.describe('editor (as editor)', () => {
  test.use({ storageState: EDITOR_STATE });
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 900, 'authoring flow runs on desktop');

  test('every block type survives save + reload unchanged', async ({ page }) => {
    await page.goto('/blog/new');
    await ready(page);
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'UX', exact: true }).click();

    const editor = page.locator('.editor-content');
    await editor.click();
    const k = page.keyboard;
    await k.type('# Field notes');
    await k.press('Enter');
    await k.type('Plain text with ');
    await k.press('ControlOrMeta+b');
    await k.type('bold');
    await k.press('ControlOrMeta+b');
    await k.press('Enter');
    await k.type('- first item');
    await k.press('Enter');
    await k.type('second item');
    await k.press('Enter');
    await k.press('Enter');
    await k.type('[ ] call the client');
    await k.press('Enter');
    await k.press('Enter');
    await k.type('```ts ');
    await k.type('const pinch = 0.04;');
    await k.press('Enter');
    await k.press('Enter');
    await k.press('Enter');
    await k.type('/table');
    await expect(page.getByRole('option', { name: /Table/ })).toBeVisible();
    await k.press('Enter');
    await k.type('Topic');
    await editor.locator(':scope > p').last().click(); // below the table (trailing paragraph)

    // Real image upload (Vercel Blob) when the server has a token.
    const png = await sharp({
      create: { width: 64, height: 40, channels: 3, background: '#0e6660' },
    })
      .png()
      .toBuffer();
    await page
      .locator('.editor input[type=file][accept^="image"]')
      .setInputFiles({ name: 'map.png', mimeType: 'image/png', buffer: png });
    const uploaded = page.locator('.editor-content figure img');
    const hasBlob = await uploaded.waitFor({ timeout: 20000 }).then(
      () => true,
      () => false,
    );
    if (!hasBlob)
      test.info().annotations.push({
        type: 'note',
        description: 'Image upload skipped: no Blob token on the server',
      });

    await expect(editor.locator('h1')).toHaveText('Field notes');
    await expect(editor.locator('strong')).toHaveText('bold');
    await expect(editor.locator('ul:not([data-type]) li')).toHaveCount(2);
    await expect(editor.locator('ul[data-type="taskList"] > li')).toHaveCount(1);
    await expect(editor.locator('pre code')).toContainText('const pinch');
    await expect(editor.locator('table th').first()).toHaveText('Topic');

    await k.press('ControlOrMeta+s');
    await expect(page.getByText(/^Saved · /)).toBeVisible();
    await expect(page).toHaveURL(/\/blog\/[^/]+\/edit$/);
    postId = page.url().split('/').at(-2) ?? '';

    await editor.blur();
    const before = await editorHtml(page);
    await page.reload();
    await ready(page);
    expect(await editorHtml(page)).toBe(before);
    await expect(page.getByLabel('Title')).toHaveValue(title);

    const stored = (await db().doc(`posts/${postId}`).get()).data();
    expect(stored?.status).toBe('draft');
    expect(stored?.contentMarkdown).toContain('# Field notes');
    expect(stored?.contentMarkdown).toContain('- [ ] call the client');
    expect(stored?.contentMarkdown).toContain('```ts');
    expect(stored?.searchText).toContain('call the client');
    if (hasBlob)
      expect(stored?.contentMarkdown).toMatch(
        /^!\[map\]\(https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/posts\//m, // own block, not in the table
      );
  });

  test('the / menu opens on the very first keystroke of a new post', async ({ page }) => {
    // Regression: the first edit re-rendered the form, which re-registered the drag-handle
    // plugin and reset all plugin views, closing the menu again.
    await page.goto('/blog/new');
    await ready(page);
    await page.locator('.editor-content').click();
    await page.keyboard.type('/tab');
    await expect(page.getByRole('option', { name: /Table/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('.editor-content table')).toBeVisible();
  });

  test('images over 10 MB are refused with a link to a compressor', async ({ page }) => {
    await page.goto('/blog/new');
    await ready(page);
    await page.locator('.editor input[type=file][accept^="image"]').setInputFiles({
      name: 'huge.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(11 * 1024 * 1024),
    });
    const toastEl = page.getByRole('alert').filter({ hasText: 'huge.png is 11.0 MB' });
    await expect(toastEl).toContainText('at most 10 MB');
    await expect(toastEl.getByRole('link', { name: /Compress image/ })).toHaveAttribute(
      'href',
      'https://www.iloveimg.com/compress-image',
    );
    await expect(page.locator('.editor-content figure')).toHaveCount(0); // nothing uploaded
  });

  test('bubble menu: links are validated and typing continues after the link', async ({ page }) => {
    await page.goto('/blog/new');
    await ready(page);
    const editor = page.locator('.editor-content');
    await editor.click();
    await page.keyboard.type('Read the brief');
    await page.keyboard.press('Shift+Home');
    await page.getByRole('button', { name: 'Link' }).click();
    await page.getByLabel('Link address').fill('javascript:alert(1)');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Link address')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Link address').fill('architectatwork.be');
    await page.keyboard.press('Enter');
    await page.keyboard.type(' now');
    await page.keyboard.press('Enter');
    await page.keyboard.type('next line');
    await expect(editor.locator('a')).toHaveAttribute('href', 'https://architectatwork.be');
    await expect(editor.locator('a')).toHaveText('Read the brief');
    await expect(editor.locator(':scope > p').first()).toHaveText('Read the brief now');
    await expect(editor.locator(':scope > p').nth(1)).toHaveText('next line');
  });

  test('a draft is hidden from visitors until it is published', async ({ page, browser }) => {
    const slug = (await db().doc(`posts/${postId}`).get()).get('slug') as string;
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    expect((await anon.request.get(`/blog/${slug}`)).status()).toBe(404);

    await page.goto(`/blog/${postId}/edit`);
    await ready(page);
    await page.getByRole('button', { name: 'Published' }).click();
    await page.getByRole('button', { name: 'Save & publish' }).click();
    await expect(page.getByText(/^Saved · /)).toBeVisible();

    const res = await anon.request.get(`/blog/${slug}`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain(title);
    expect(html).toContain('<span class="hljs-keyword">const</span>');
    await anon.close();
  });

  test('editing an existing post persists changes', async ({ page }) => {
    await page.goto(`/blog/${postId}/edit`);
    await ready(page);
    await page.getByLabel(/Excerpt/).fill('Updated excerpt from e2e');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText(/^Saved · /)).toBeVisible();
    await page.reload();
    await ready(page);
    await expect(page.getByLabel(/Excerpt/)).toHaveValue('Updated excerpt from e2e');
    expect((await db().doc(`posts/${postId}`).get()).get('authorId')).toBeTruthy();
  });

  test('a Figma link from the / menu becomes an interactive embed for readers', async ({
    page,
    browser,
  }) => {
    const link = 'https://www.figma.com/design/BAZsTPbh6W1r66Bdo/Arrival-zone?node-id=0-3';
    await page.goto(`/blog/${postId}/edit`);
    await ready(page);
    await page.locator('.editor-content > *').last().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/figma');
    await expect(page.getByRole('option', { name: /Figma/ })).toBeVisible();
    await page.keyboard.press('Enter');

    const input = page.getByLabel('Figma link');
    await input.fill('https://evil.com/design/BAZsTPbh6W1r66Bdo');
    await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill(link);
    await input.press('Enter');
    await expect(page.locator('.editor-content iframe')).toHaveAttribute(
      'src',
      /^https:\/\/embed\.figma\.com\/design\/BAZsTPbh6W1r66Bdo\?embed-host=/,
    );
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText(/^Saved · /)).toBeVisible();

    const stored = (await db().doc(`posts/${postId}`).get()).data();
    expect(stored?.contentMarkdown).toContain(`[View in Figma](${link})`);
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const html = await (await anon.request.get(`/blog/${stored?.slug as string}`)).text();
    expect(html).toContain('src="https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=');
    expect(html).toContain('Open in Figma');
    await anon.close();
  });

  test('a Vimeo link from the / menu becomes a player for readers', async ({ page, browser }) => {
    const link = 'https://vimeo.com/76979871';
    await page.goto(`/blog/${postId}/edit`);
    await ready(page);
    await page.locator('.editor-content > *').last().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/vimeo');
    await expect(page.getByRole('option', { name: /Vimeo/ })).toBeVisible();
    await page.keyboard.press('Enter');

    const input = page.getByLabel('Vimeo link');
    await input.fill('https://evil.com/76979871');
    await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill(link);
    await input.press('Enter');
    await expect(page.locator('.editor-content .embed--vimeo iframe')).toHaveAttribute(
      'src',
      'https://player.vimeo.com/video/76979871?dnt=1',
    );
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText(/^Saved · /)).toBeVisible();

    const stored = (await db().doc(`posts/${postId}`).get()).data();
    expect(stored?.contentMarkdown).toContain(`[Watch on Vimeo](${link})`);
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const html = await (await anon.request.get(`/blog/${stored?.slug as string}`)).text();
    expect(html).toContain('src="https://player.vimeo.com/video/76979871?dnt=1"');
    await anon.close();
  });

  test('a video from the / menu is uploaded and plays for readers', async ({ page, browser }) => {
    await page.goto(`/blog/${postId}/edit`);
    await ready(page);
    await page.locator('.editor-content > *').last().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/video');
    await expect(page.getByRole('option', { name: /Video/ })).toBeVisible();
    const chooser = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    // Blob checks type + size, not the bytes, so a stub file is enough here.
    await (
      await chooser
    ).setFiles({ name: 'walkthrough.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2048) });
    const video = page.locator('.editor-content video');
    await expect(video).toHaveAttribute(
      'src',
      /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/videos\/walkthrough-/,
      { timeout: 30000 },
    );
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByText(/^Saved · /)).toBeVisible();

    const stored = (await db().doc(`posts/${postId}`).get()).data();
    expect(stored?.contentMarkdown).toMatch(/\[▶ Video\]\(https:\/\/\S+\/videos\/walkthrough-/);
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const html = await (await anon.request.get(`/blog/${stored?.slug as string}`)).text();
    expect(html).toMatch(/<video src="https:\/\/\S+\/videos\/walkthrough-[^"]+" controls/);
    await anon.close();
  });
});

test.describe('editor (anonymous)', () => {
  test('cannot reach the editor pages', async ({ page }) => {
    await page.goto('/blog/new');
    await expect(page).toHaveURL(/\/login\?next=%2Fblog%2Fnew$/);
    await page.goto('/blog/some-id/edit');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test('cannot call the post actions', async ({ request }) => {
    const post = {
      title: 'x',
      excerpt: '',
      content: { type: 'doc', content: [] },
      category: 'ux',
      status: 'draft',
      aiUsed: false,
    };
    expect((await request.post('/_actions/posts.create', { data: post })).status()).toBe(401);
    expect(
      (await request.post('/_actions/posts.update', { data: { id: 'x', post } })).status(),
    ).toBe(401);
    expect((await request.post('/_actions/posts.delete', { data: { id: 'x' } })).status()).toBe(
      401,
    );
  });
});
