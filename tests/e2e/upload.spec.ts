import { expect, test } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';

// The upload endpoint refuses before it ever talks to Vercel Blob.
const tokenRequest = (pathname: string) => ({
  data: {
    type: 'blob.generate-client-token',
    payload: { pathname, clientPayload: null, multipart: false },
  },
});

test.describe('upload endpoint, anonymous', () => {
  test('anonymous visitors are refused', async ({ request }) => {
    const res = await request.post('/api/upload', tokenRequest('posts/a.png'));
    expect(res.status()).toBe(401);
  });
});

test.describe('upload endpoint, editor', () => {
  test.use({ storageState: EDITOR_STATE });

  test('paths outside the allowed folders are refused', async ({ request }) => {
    expect((await request.post('/api/upload', tokenRequest('secrets/a.png'))).status()).toBe(403);
    expect((await request.post('/api/upload', tokenRequest('avatars/not-me/a.png'))).status()).toBe(
      403,
    );
  });

  test('non-images are refused', async ({ request }) => {
    expect((await request.post('/api/upload', tokenRequest('posts/notes.pdf'))).status()).toBe(400);
    expect((await request.post('/api/upload', tokenRequest('posts/logo.svg'))).status()).toBe(400);
  });

  test('other event types are refused', async ({ request }) => {
    expect(
      (
        await request.post('/api/upload', { data: { type: 'blob.upload-completed', payload: {} } })
      ).status(),
    ).toBe(400);
  });
});
