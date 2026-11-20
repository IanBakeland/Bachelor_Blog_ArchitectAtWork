// Who may upload what, where (AGENTS.md §5). Pure: unit-tested in tests/unit/upload-policy.test.ts.
import { MAX_FILE_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '../../config/uploads';
import type { SessionUser } from '../types';

export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES;
/** Raster images only. SVG is excluded on purpose: it can carry scripts. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const IMAGE_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(jpe?g|png|webp|gif|avif)$/i;
export const DOCUMENT_TYPES = ['application/pdf'];
const DOCUMENT_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.pdf$/i;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const VIDEO_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(mp4|webm|mov)$/i;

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
  // Downloadable post documents: PDF only, larger limit.
  if (folder === 'files' && parts.length === 2) {
    if (!second || !DOCUMENT_FILE.test(second))
      return { ok: false, status: 400, error: 'Only PDF documents can be attached.' };
    return {
      ok: true,
      options: {
        allowedContentTypes: DOCUMENT_TYPES,
        maximumSizeInBytes: MAX_FILE_BYTES,
        addRandomSuffix: true,
      },
    };
  }

  // Videos in a post body: MP4/WebM/MOV, larger limit.
  if (folder === 'videos' && parts.length === 2) {
    if (!second || !VIDEO_FILE.test(second))
      return { ok: false, status: 400, error: 'Only MP4, WebM or MOV videos can be uploaded.' };
    return {
      ok: true,
      options: {
        allowedContentTypes: VIDEO_TYPES,
        maximumSizeInBytes: MAX_VIDEO_BYTES,
        addRandomSuffix: true,
      },
    };
  }

  const inSharedFolder = (folder === 'posts' || folder === 'covers') && parts.length === 2;
  const inOwnAvatarFolder = folder === 'avatars' && second === user.uid && parts.length === 3;
  if (!inSharedFolder && !inOwnAvatarFolder) {
    return {
      ok: false,
      status: 403,
      error:
        'Uploads are only allowed in posts/, covers/, files/, videos/ or your own avatars/ folder.',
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
