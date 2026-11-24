// Cross-island events. Islands are separate React roots, so they talk through window events.
import type { Category } from '../../config/categories';

export interface TimeEntryDTO {
  id: string;
  userIds: string[];
  date: string;
  durationMinutes: number;
  description: string;
  postId?: string;
  taskId?: string;
  category?: Category;
}

export interface LogTimeRequest {
  /** Edit this entry; omit to create a new one. */
  entry?: TimeEntryDTO;
  /** Pre-link a new entry (e.g. from a post or task). */
  preset?: { postId?: string; taskId?: string };
}

interface AppEvents {
  'app:log-time': LogTimeRequest;
  'app:time-saved': { entry: TimeEntryDTO; created: boolean };
  'app:time-deleted': { id: string };
}

export function emit<K extends keyof AppEvents>(name: K, detail: AppEvents[K]): void {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on<K extends keyof AppEvents>(
  name: K,
  handler: (detail: AppEvents[K]) => void,
): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<AppEvents[K]>).detail);
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener);
}
