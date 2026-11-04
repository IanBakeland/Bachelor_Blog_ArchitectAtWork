// Browser → Vercel Blob upload via /api/upload (token is issued only to editors).
import { upload } from '@vercel/blob/client';
import { MAX_IMAGE_BYTES, MAX_IMAGE_MB } from '../../config/uploads';
import { slugify } from '../slug';

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
export const IMAGE_ACCEPT = Object.keys(TYPES).join(',');
/** Shown next to every image upload control. */
export const IMAGE_HINT = `JPG, PNG, WebP, GIF or AVIF · max ${MAX_IMAGE_MB} MB`;

export type UploadFolder = 'posts' | 'covers' | `avatars/${string}`;

/** Where we send people whose image is too large. */
export const COMPRESS_LINK = {
  href: 'https://www.iloveimg.com/compress-image',
  label: 'Compress image ↗',
};

/** A file the upload refuses; `link` points to a fix (too large → online compressor). */
export class ImageProblem extends Error {
  constructor(
    message: string,
    readonly link?: typeof COMPRESS_LINK,
  ) {
    super(message);
  }
}

export function imageProblem(file: File): ImageProblem | null {
  if (!TYPES[file.type])
    return new ImageProblem(`${file.name}: only JPG, PNG, WebP, GIF or AVIF images.`);
  if (file.size > MAX_IMAGE_BYTES)
    return new ImageProblem(
      `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. Images can be at most ${MAX_IMAGE_MB} MB: compress it first, e.g. with iLoveIMG.`,
      COMPRESS_LINK,
    );
  return null;
}

/** Message + optional fix link for any upload error, ready for `toast`. */
export function uploadError(err: unknown): [string, typeof COMPRESS_LINK | undefined] {
  if (err instanceof ImageProblem) return [err.message, err.link];
  return [err instanceof Error ? `Upload failed: ${err.message}` : 'Upload failed.', undefined];
}

export async function uploadImage(
  file: File,
  folder: UploadFolder,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; pathname: string }> {
  const problem = imageProblem(file);
  if (problem) throw problem;
  const name = `${slugify(file.name.replace(/\.[^.]+$/, '')) || 'image'}.${TYPES[file.type]}`;
  const blob = await upload(`${folder}/${name}`, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
  });
  return { url: blob.url, pathname: blob.pathname };
}
