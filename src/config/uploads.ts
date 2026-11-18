/** Largest image an editor may upload (post images, covers, avatars). Browser and server both use this. */
export const MAX_IMAGE_MB = 10;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

/** Downloadable documents attached to a post (PDF only). */
export const MAX_FILE_MB = 25;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const MAX_POST_FILES = 5;
