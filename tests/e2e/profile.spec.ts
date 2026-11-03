import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { expect, test } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });

test.describe.configure({ mode: 'serial' });
test.use({ storageState: EDITOR_STATE });
test.skip(({ viewport }) => (viewport?.width ?? 0) < 900, 'header avatar check runs on desktop');

test('profile shows name, roles and the private email', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { level: 1, name: 'E2E Editor' })).toBeVisible();
  await expect(page.getByText(E2E_EDITOR_EMAIL)).toBeVisible();
  await expect(page.getByText('Editor', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send password reset email' })).toBeVisible();
});

test('a saved photo shows in the header avatar and the homepage team section', async ({ page }) => {
  const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const url = `https://e2etest.public.blob.vercel-storage.com/avatars/${uid}/me-abc123.png`;
  const users = getFirestore(app()).doc(`users/${uid}`);

  await page.goto('/profile');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const saved = await page.evaluate(async (photo) => {
    const res = await fetch('/_actions/users.updatePhoto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: photo }),
    });
    return res.status;
  }, url);
  expect(saved).toBe(200);

  await page.reload();
  await expect(page.locator('.site-header').first().locator(`img[src="${url}"]`)).toHaveCount(1);

  await users.update({ active: true }); // e2e user is normally hidden from the team section
  try {
    await page.goto('/');
    await expect(page.locator(`.team img[src="${url}"]`)).toHaveCount(1);
  } finally {
    // Leave the e2e account clean: hidden and without the fake photo URL.
    await users.update({ active: false, photoUrl: FieldValue.delete() });
  }
});

test('someone else’s avatar URL is refused', async ({ request }) => {
  const res = await request.post('/_actions/users.updatePhoto', {
    data: { url: 'https://e2etest.public.blob.vercel-storage.com/avatars/someone-else/x.png' },
  });
  expect(res.status()).toBe(400);
});

test('a valid avatar path gets an upload token (or a clear 503 without Blob)', async ({
  request,
}) => {
  const uid = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const res = await request.post('/api/upload', {
    data: {
      type: 'blob.generate-client-token',
      payload: { pathname: `avatars/${uid}/me.png`, clientPayload: null, multipart: false },
    },
  });
  if (res.status() === 503) {
    expect((await res.json()).error).toContain('BLOB_READ_WRITE_TOKEN');
  } else {
    expect(res.status()).toBe(200);
    expect(typeof (await res.json()).clientToken).toBe('string');
  }
});
