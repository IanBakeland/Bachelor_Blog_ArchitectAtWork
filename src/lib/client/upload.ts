// Browser → Vercel Blob upload via /api/upload (token is issued only to editors).
import { upload } from '@vercel/blob/client';
import {
  MAX_FILE_BYTES,
  MAX_FILE_MB,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_MB,
} from '../../config/uploads';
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

export const DOCUMENT_ACCEPT = 'application/pdf,.pdf';
export const DOCUMENT_HINT = `PDF · max ${MAX_FILE_MB} MB`;

/** Uploads a downloadable PDF to files/; keeps the original file name for display. */
export async function uploadDocument(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; path: string; name: string; size: number }> {
  if (file.type !== 'application/pdf') throw new ImageProblem(`${file.name}: only PDF documents.`);
  if (file.size > MAX_FILE_BYTES)
    throw new ImageProblem(
      `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. Documents can be at most ${MAX_FILE_MB} MB.`,
    );
  const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'document';
  const blob = await upload(`files/${base}.pdf`, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
  });
  return { url: blob.url, path: blob.pathname, name: file.name, size: file.size };
}

const VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};
export const VIDEO_ACCEPT = Object.keys(VIDEO_TYPES).join(',');
export const VIDEO_HINT = `MP4, WebM or MOV · max ${MAX_VIDEO_MB} MB`;

/** Uploads a video for the post body to videos/. */
export async function uploadVideo(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string }> {
  const ext = VIDEO_TYPES[file.type];
  if (!ext) throw new ImageProblem(`${file.name}: only MP4, WebM or MOV videos.`);
  if (file.size > MAX_VIDEO_BYTES)
    throw new ImageProblem(
      `${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. Videos can be at most ${MAX_VIDEO_MB} MB.`,
    );
  const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'video';
  const blob = await upload(`videos/${base}.${ext}`, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
  });
  return { url: blob.url };
}
