import { describe, expect, it } from 'vitest';
import { isOwnAvatarUrl, MAX_UPLOAD_BYTES, uploadPolicy } from '../../src/lib/server/upload-policy';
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

describe('uploadPolicy: post documents (files/)', () => {
  it('allows a PDF up to 25 MB', () => {
    const decision = uploadPolicy(editor, 'files/thesis-plan.pdf');
    expect(decision.ok && decision.options).toEqual({
      allowedContentTypes: ['application/pdf'],
      maximumSizeInBytes: 25 * 1024 * 1024,
      addRandomSuffix: true,
    });
  });
  it('rejects anonymous visitors', () => {
    expect(uploadPolicy(null, 'files/a.pdf')).toMatchObject({ ok: false, status: 401 });
  });
  it.each(['files/a.png', 'files/run.html', 'files/a.pdf.exe', 'files/.pdf'])(
    'rejects non-PDFs: %s',
    (p) => {
      expect(uploadPolicy(editor, p)).toMatchObject({ ok: false, status: 400 });
    },
  );
  it('rejects nested paths', () => {
    expect(uploadPolicy(editor, 'files/x/a.pdf')).toMatchObject({ ok: false, status: 403 });
  });
});

describe('isOwnAvatarUrl', () => {
  const base = 'https://abc123.public.blob.vercel-storage.com';
  it('accepts a blob file in the own avatar folder', () => {
    expect(isOwnAvatarUrl(`${base}/avatars/u1/me-x7Yz.png`, 'u1')).toBe(true);
  });
  it.each([
    `${base}/avatars/u2/me.png`,
    `${base}/posts/me.png`,
    `http://abc123.public.blob.vercel-storage.com/avatars/u1/me.png`,
    `https://evil.example/avatars/u1/me.png`,
    `https://abc123.public.blob.vercel-storage.com.evil.example/avatars/u1/me.png`,
    `${base}/avatars/u1/../u2/me.png`,
    'not a url',
  ])('rejects %s', (url) => {
    expect(isOwnAvatarUrl(url, 'u1')).toBe(false);
  });
});

describe('uploadPolicy: post videos (videos/)', () => {
  it('allows MP4/WebM/MOV up to 50 MB', () => {
    const decision = uploadPolicy(editor, 'videos/demo.mp4');
    expect(decision.ok && decision.options).toEqual({
      allowedContentTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
      maximumSizeInBytes: 50 * 1024 * 1024,
      addRandomSuffix: true,
    });
    expect(uploadPolicy(editor, 'videos/clip.MOV').ok).toBe(true);
  });
  it('rejects anonymous visitors', () => {
    expect(uploadPolicy(null, 'videos/a.mp4')).toMatchObject({ ok: false, status: 401 });
  });
  it.each(['videos/a.png', 'videos/a.mp4.exe', 'videos/.mp4', 'posts/a.mp4'])(
    'rejects non-videos: %s',
    (p) => {
      expect(uploadPolicy(editor, p)).toMatchObject({ ok: false, status: 400 });
    },
  );
  it('rejects nested paths', () => {
    expect(uploadPolicy(editor, 'videos/x/a.mp4')).toMatchObject({ ok: false, status: 403 });
  });
});
