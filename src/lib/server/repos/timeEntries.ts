import { FieldValue } from 'firebase-admin/firestore';
import type { TimeEntry } from '../../models';
import { db } from '../firebase-admin';
import { defined, fromDoc } from './convert';

const entries = () => db.collection('timeEntries');

/** Filters are optional; dates are 'YYYY-MM-DD' strings, so string comparison is date order. */
export async function listEntries(
  filter: { userId?: string; from?: string; to?: string; postId?: string; taskId?: string } = {},
): Promise<TimeEntry[]> {
  let q: FirebaseFirestore.Query = entries();
  if (filter.userId) q = q.where('userId', '==', filter.userId);
  if (filter.postId) q = q.where('postId', '==', filter.postId);
  if (filter.taskId) q = q.where('taskId', '==', filter.taskId);
  if (filter.from) q = q.where('date', '>=', filter.from);
  if (filter.to) q = q.where('date', '<=', filter.to);
  return (await q.orderBy('date', 'desc').get()).docs.map((d) => fromDoc<TimeEntry>(d));
}

export async function getEntry(id: string): Promise<TimeEntry | null> {
  const snap = await entries().doc(id).get();
  return snap.exists ? fromDoc<TimeEntry>(snap) : null;
}

/** Optional links that must be removed (not kept) when cleared on edit. */
const CLEARABLE = ['postId', 'taskId', 'category'] as const;

type EntryWrite = Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt'>;

/** All or nothing: one entry per person when time is logged for several people. */
export async function createEntries(list: EntryWrite[]): Promise<string[]> {
  const batch = db.batch();
  const refs = list.map((data) => {
    const ref = entries().doc();
    batch.create(
      ref,
      defined({
        ...data,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }),
    );
    return ref;
  });
  await batch.commit();
  return refs.map((r) => r.id);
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
    .update({ ...defined(data), ...cleared, updatedAt: FieldValue.serverTimestamp() });
}

export async function deleteEntry(id: string): Promise<void> {
  await entries().doc(id).delete();
}
