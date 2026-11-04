// Browser → Vercel Blob upload via /api/upload (token is issued only to editors).
import { upload } from '@vercel/blob/client';
import { slugify } from '../slug';

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
export const IMAGE_ACCEPT = Object.keys(TYPES).join(',');
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Shown next to every image upload control. */
export const IMAGE_HINT = 'JPG, PNG, WebP, GIF or AVIF · max 10 MB';

export type UploadFolder = 'posts' | 'covers' | `avatars/${string}`;

export function imageProblem(file: File): string | null {
  if (!TYPES[file.type]) return `${file.name}: only JPG, PNG, WebP, GIF or AVIF images.`;
  if (file.size > MAX_IMAGE_BYTES)
    return `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. Images can be at most 10 MB.`;
  return null;
}

export async function uploadImage(
  file: File,
  folder: UploadFolder,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; pathname: string }> {
  const problem = imageProblem(file);
  if (problem) throw new Error(problem);
  const name = `${slugify(file.name.replace(/\.[^.]+$/, '')) || 'image'}.${TYPES[file.type]}`;
  const blob = await upload(`${folder}/${name}`, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
  });
  return { url: blob.url, pathname: blob.pathname };
}
