import { getFirestore } from 'firebase-admin/firestore';
import { expect, test } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';

// Calls Astro Actions over their real RPC endpoint (/_actions/<name>).
const db = () => getFirestore(initAdmin({ projectId: 'architect-at-work', useEmulators: true }));
const unique = `E2E Tag ${Date.now()}`;
const slug = unique.toLowerCase().replace(/[^a-z0-9]+/g, '-');

test.describe.configure({ mode: 'serial' });

test('anonymous visitors cannot create tags', async ({ request }) => {
  const res = await request.post('/_actions/tags.create', { data: { name: unique } });
  expect(res.status()).toBe(401);
  expect((await db().doc(`tags/${slug}`).get()).exists).toBe(false);
});

test.describe('as editor', () => {
  test.use({ storageState: EDITOR_STATE });

  test('creates a tag, and the same name in another case returns the existing one', async ({
    request,
  }) => {
    const first = await request.post('/_actions/tags.create', { data: { name: unique } });
    expect(first.status()).toBe(200);
    expect(await first.text()).toContain(unique);

    const again = await request.post('/_actions/tags.create', {
      data: { name: unique.toUpperCase() },
    });
    expect(again.status()).toBe(200);

    const snap = await db().doc(`tags/${slug}`).get();
    expect(snap.get('name')).toBe(unique); // first spelling kept, no second doc
    expect(snap.get('slug')).toBe(slug);
    expect((await db().collection('tags').where('slug', '==', slug).get()).size).toBe(1);
  });

  test('rejects an empty name with a validation error', async ({ request }) => {
    const res = await request.post('/_actions/tags.create', { data: { name: '   ' } });
    expect(res.status()).toBe(400);
  });
});
