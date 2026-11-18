/** "840 KB", "2.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Vercel Blob serves the file with `Content-Disposition: attachment` for `?download=1`. */
export const downloadUrl = (url: string) => `${url}?download=1`;
