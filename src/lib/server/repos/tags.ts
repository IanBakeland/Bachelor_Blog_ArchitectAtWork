import { FieldValue } from 'firebase-admin/firestore';
import { TAG_COLORS, type TagColor } from '../../../config/site';
import type { Tag } from '../../models';
import { slugify } from '../../slug';
import { db } from '../firebase-admin';
import { fromDoc } from './convert';

const tags = () => db.collection('tags');

export async function listTags(): Promise<Tag[]> {
  const snap = await tags().orderBy('name').get();
  return snap.docs.map((d) => fromDoc<Tag>(d));
}

/**
 * Creates a tag, or returns the existing one with the same slug. The doc ID is
 * the slug, so "Research" and "research" can never both exist (case-insensitive).
 */
export async function createTag(input: {
  name: string;
  color?: TagColor;
  createdBy: string;
}): Promise<{ tag: Tag; created: boolean }> {
  const slug = slugify(input.name);
  const ref = tags().doc(slug);
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) return { tag: fromDoc<Tag>(existing), created: false };
    const count = (await tx.get(tags().count())).data().count;
    const color = input.color ?? TAG_COLORS[count % TAG_COLORS.length] ?? 'stone';
    tx.create(ref, {
      name: input.name,
      slug,
      color,
      createdBy: input.createdBy,
      createdAt: FieldValue.serverTimestamp(),
    });
    return {
      tag: {
        id: slug,
        name: input.name,
        slug,
        color,
        createdBy: input.createdBy,
        createdAt: new Date(),
      },
      created: true,
    };
  });
}
