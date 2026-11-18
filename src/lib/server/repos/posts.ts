import { FieldValue } from 'firebase-admin/firestore';
import type { Post, PostMeta } from '../../models';
import { db } from '../firebase-admin';
import { defined, fromDoc } from './convert';

const posts = () => db.collection('posts');

/** Fields for lists/filters: never the heavy content (AGENTS.md §7). */
const META_FIELDS = [
  'title',
  'slug',
  'excerpt',
  'coverImage',
  'attachments',
  'category',
  'tagIds',
  'authorId',
  'contributorIds',
  'status',
  'publishedAt',
  'aiUsed',
  'aiNotes',
  'source',
  'createdAt',
  'updatedAt',
  'updatedBy',
];

export async function getPost(id: string): Promise<Post | null> {
  const snap = await posts().doc(id).get();
  return snap.exists ? fromDoc<Post>(snap) : null;
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const snap = await posts().where('slug', '==', slug).limit(1).get();
  const doc = snap.docs[0];
  return doc ? fromDoc<Post>(doc) : null;
}

export async function listPublishedMeta(limit?: number): Promise<PostMeta[]> {
  let q = posts()
    .where('status', '==', 'published')
    .orderBy('publishedAt', 'desc')
    .select(...META_FIELDS);
  if (limit) q = q.limit(limit);
  return (await q.get()).docs.map((d) => fromDoc<PostMeta>(d));
}

/** Published posts for the blog overview: metadata + searchText, never the content JSON. */
export async function listPublishedForOverview(): Promise<(PostMeta & { searchText: string })[]> {
  const snap = await posts()
    .where('status', '==', 'published')
    .orderBy('publishedAt', 'desc')
    .select(...META_FIELDS, 'searchText')
    .get();
  return snap.docs.map((d) => fromDoc<PostMeta & { id: string; searchText: string }>(d));
}

export async function listDraftsMeta(): Promise<PostMeta[]> {
  const snap = await posts()
    .where('status', '==', 'draft')
    .orderBy('updatedAt', 'desc')
    .select(...META_FIELDS)
    .get();
  return snap.docs.map((d) => fromDoc<PostMeta>(d));
}

export async function slugExists(slug: string, exceptId?: string): Promise<boolean> {
  const snap = await posts().where('slug', '==', slug).select().limit(2).get();
  return snap.docs.some((d) => d.id !== exceptId);
}

type PostWrite = Omit<Post, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt' | 'source'> & {
  publishedAt?: Date;
};

export async function createPost(data: PostWrite, id?: string): Promise<string> {
  const ref = id ? posts().doc(id) : posts().doc();
  await ref.create(
    defined({
      ...data,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }),
  );
  return ref.id;
}

/** Optional fields that must be removed (not kept) when the editor clears them. */
const CLEARABLE = ['coverImage', 'publishedAt', 'aiNotes', 'category'] as const;

/** authorId and createdAt are never updated here (immutable, AGENTS.md §5). */
export async function updatePost(
  id: string,
  data: Partial<Omit<PostWrite, 'authorId'>>,
): Promise<void> {
  const cleared = Object.fromEntries(
    CLEARABLE.filter((k) => k in data && data[k] === undefined).map((k) => [
      k,
      FieldValue.delete(),
    ]),
  );
  await posts()
    .doc(id)
    .update({ ...defined(data), ...cleared, updatedAt: FieldValue.serverTimestamp() });
}

export async function deletePost(id: string): Promise<void> {
  await posts().doc(id).delete();
}

/** Post titles for link pickers and labels. Visitors never get drafts (AGENTS.md §5). */
export async function listPostLinks(
  includeDrafts: boolean,
): Promise<{ id: string; title: string; slug?: string; category: Post['category'] }[]> {
  const snap = await posts().select('title', 'slug', 'category', 'status').get();
  return snap.docs
    .filter((d) => includeDrafts || d.get('status') === 'published')
    .map((d) => {
      const published = d.get('status') === 'published';
      return {
        id: d.id,
        title: String(d.get('title') || 'Untitled') + (published ? '' : ' (draft)'),
        ...(published ? { slug: String(d.get('slug')) } : {}),
        category: d.get('category') as Post['category'],
      };
    });
}
