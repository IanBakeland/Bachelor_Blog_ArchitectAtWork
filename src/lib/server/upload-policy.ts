// Who may upload what, where (AGENTS.md §5). Pure: unit-tested in tests/unit/upload-policy.test.ts.
import { MAX_IMAGE_BYTES } from '../../config/uploads';
import type { SessionUser } from '../types';

export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES;
/** Raster images only. SVG is excluded on purpose: it can carry scripts. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const IMAGE_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(jpe?g|png|webp|gif|avif)$/i;

export type UploadDecision =
  | {
      ok: true;
      options: { allowedContentTypes: string[]; maximumSizeInBytes: number; addRandomSuffix: true };
    }
  | { ok: false; status: 401 | 403 | 400; error: string };

export function uploadPolicy(
  user: SessionUser | null | undefined,
  pathname: string,
): UploadDecision {
  if (!user || user.role !== 'editor')
    return { ok: false, status: 401, error: 'Log in to upload images.' };

  const parts = pathname.split('/');
  const [folder, second, third] = parts;
  const inSharedFolder = (folder === 'posts' || folder === 'covers') && parts.length === 2;
  const inOwnAvatarFolder = folder === 'avatars' && second === user.uid && parts.length === 3;
  if (!inSharedFolder && !inOwnAvatarFolder) {
    return {
      ok: false,
      status: 403,
      error: 'Uploads are only allowed in posts/, covers/ or your own avatars/ folder.',
    };
  }

  const file = inSharedFolder ? second : third;
  if (!file || !IMAGE_FILE.test(file)) {
    return {
      ok: false,
      status: 400,
      error: 'Only JPG, PNG, WebP, GIF or AVIF images can be uploaded.',
    };
  }

  return {
    ok: true,
    options: {
      allowedContentTypes: IMAGE_TYPES,
      maximumSizeInBytes: MAX_UPLOAD_BYTES,
      addRandomSuffix: true,
    },
  };
}

/** True when `url` is a public Vercel Blob file inside this user's own avatars/ folder. */
export function isOwnAvatarUrl(url: string, uid: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'https:' &&
    /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(parsed.hostname) &&
    parsed.pathname.startsWith(`/avatars/${uid}/`) &&
    !parsed.pathname.includes('..')
  );
}
