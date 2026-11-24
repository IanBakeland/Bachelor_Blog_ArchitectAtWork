import { FieldValue } from 'firebase-admin/firestore';
import type { TimeEntry } from '../../models';
import { db } from '../firebase-admin';
import { defined, fromDoc } from './convert';

const entries = () => db.collection('timeEntries');

/**
 * Older entries have one `userId`; newer ones have `userIds` (and `userId` = the first person,
 * so code that only knows `userId` still works). Everything past this point uses `userIds`.
 */
function toEntry(snap: FirebaseFirestore.DocumentSnapshot): TimeEntry {
  const { userId, ...e } = fromDoc<TimeEntry & { userId?: string }>(snap);
  return { ...e, userIds: e.userIds?.length ? e.userIds : userId ? [userId] : [] };
}

/** Writes the legacy `userId` next to `userIds` (see toEntry). */
const withLegacy = <T extends { userIds?: string[] }>(data: T) =>
  data.userIds ? { ...data, userId: data.userIds[0] } : data;

/** Filters are optional; dates are 'YYYY-MM-DD' strings, so string comparison is date order. */
export async function listEntries(
  filter: { from?: string; to?: string; postId?: string; taskId?: string } = {},
): Promise<TimeEntry[]> {
  let q: FirebaseFirestore.Query = entries();
  if (filter.postId) q = q.where('postId', '==', filter.postId);
  if (filter.taskId) q = q.where('taskId', '==', filter.taskId);
  if (filter.from) q = q.where('date', '>=', filter.from);
  if (filter.to) q = q.where('date', '<=', filter.to);
  return (await q.orderBy('date', 'desc').get()).docs.map(toEntry);
}

export async function getEntry(id: string): Promise<TimeEntry | null> {
  const snap = await entries().doc(id).get();
  return snap.exists ? toEntry(snap) : null;
}

/** Optional links that must be removed (not kept) when cleared on edit. */
const CLEARABLE = ['postId', 'taskId', 'category'] as const;

type EntryWrite = Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt'>;

export async function createEntry(data: EntryWrite): Promise<string> {
  const ref = entries().doc();
  await ref.create(
    defined({
      ...withLegacy(data),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }),
  );
  return ref.id;
}

export async function updateEntry(
  id: string,
  data: Partial<Omit<EntryWrite, 'createdBy'>>,
): Promise<void> {
  const cleared = Object.fromEntries(
    CLEARABLE.filter((k) => k in data && data[k] === undefined).map((k) => [
      k,
      FieldValue.delete(),
    ]),
  );
  await entries()
    .doc(id)
    .update({ ...defined(withLegacy(data)), ...cleared, updatedAt: FieldValue.serverTimestamp() });
}

export async function deleteEntry(id: string): Promise<void> {
  await entries().doc(id).delete();
}
