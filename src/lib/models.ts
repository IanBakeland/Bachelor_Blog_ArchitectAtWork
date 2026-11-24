// Domain types as the app sees them (Firestore Timestamps converted to Date).
// Client-safe: no server imports. Field meaning: docs/data-model.md.
import type { Category } from '../config/categories';
import type { TaskStatus } from '../config/statuses';
import type { TagColor } from '../config/site';
import type { Role } from './types';

export type PostStatus = 'draft' | 'published';

export interface NotionSource {
  type: 'notion';
  url: string;
  notionId: string;
  importedAt: Date;
}

export interface User {
  id: string;
  displayName: string;
  fullName: string;
  thesisRole: string;
  role: Role;
  photoUrl?: string;
  initials: string;
  color: string;
  active: boolean;
  order: number;
}

export interface Tag {
  id: string; // = slug
  name: string;
  slug: string;
  color: TagColor;
  createdBy: string;
  createdAt: Date;
}

export interface PostAttachment {
  url: string;
  path: string;
  name: string;
  /** Bytes. */
  size: number;
}

/** Everything except the heavy content fields, for lists and filters. */
export interface PostMeta {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage?: { url: string; path: string; alt: string };
  /** Downloadable PDFs (Vercel Blob, files/). Missing on older posts. */
  attachments?: PostAttachment[];
  category?: Category;
  tagIds: string[];
  authorId: string;
  contributorIds: string[];
  status: PostStatus;
  publishedAt?: Date;
  aiUsed: boolean;
  aiNotes?: string;
  source?: NotionSource;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

export interface Post extends PostMeta {
  content: Record<string, unknown>;
  contentMarkdown: string;
  searchText: string;
  notionExtra?: Record<string, unknown>;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeIds: string[];
  category?: Category;
  tagIds: string[];
  dueDate?: string;
  startDate?: string;
  relatedPostId?: string;
  estimatedMinutes?: number;
  /** Monday of the planning week. */
  week?: string;
  order: number;
  source?: NotionSource;
  notionExtra?: Record<string, unknown>;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeEntry {
  id: string;
  /** Everyone who worked this time together; each of them gets the full duration. */
  userIds: string[];
  date: string;
  durationMinutes: number;
  description: string;
  postId?: string;
  taskId?: string;
  category?: Category;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
