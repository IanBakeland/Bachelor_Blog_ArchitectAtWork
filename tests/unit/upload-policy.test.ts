import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, uploadPolicy } from '../../src/lib/server/upload-policy';
import type { SessionUser } from '../../src/lib/types';

const editor: SessionUser = {
  uid: 'u1',
  role: 'editor',
  displayName: 'Ian',
  initials: 'IB',
  color: 'ian',
};

describe('uploadPolicy', () => {
  it('rejects anonymous visitors', () => {
    expect(uploadPolicy(null, 'posts/a.png')).toMatchObject({ ok: false, status: 401 });
    expect(uploadPolicy(undefined, 'posts/a.png')).toMatchObject({ ok: false, status: 401 });
  });

  it.each(['posts/photo.jpg', 'covers/cover.webp', 'avatars/u1/me.png', 'posts/IMG_0537.JPEG'])(
    'allows %s',
    (p) => {
      expect(uploadPolicy(editor, p).ok).toBe(true);
    },
  );

  it.each([
    'secrets/a.png',
    'avatars/someone-else/me.png',
    'avatars/me.png',
    'posts/nested/a.png',
    '../posts/a.png',
    'posts/../avatars/u1/a.png',
    '',
  ])('rejects path outside the allowed folders: %s', (p) => {
    expect(uploadPolicy(editor, p)).toMatchObject({ ok: false, status: 403 });
  });

  it.each(['posts/notes.pdf', 'posts/logo.svg', 'posts/run.html', 'posts/.png', 'posts/a.png.exe'])(
    'rejects non-images: %s',
    (p) => {
      expect(uploadPolicy(editor, p)).toMatchObject({ ok: false, status: 400 });
    },
  );

  it('limits the token to raster images up to 10 MB with a random suffix', () => {
    const decision = uploadPolicy(editor, 'posts/a.png');
    expect(decision.ok && decision.options).toEqual({
      allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
      maximumSizeInBytes: MAX_UPLOAD_BYTES,
      addRandomSuffix: true,
    });
    expect(MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024);
  });
});
