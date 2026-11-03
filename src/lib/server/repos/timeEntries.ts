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

type EntryWrite = Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt'>;

export async function createEntry(data: EntryWrite): Promise<string> {
  const ref = entries().doc();
  await ref.create(
    defined({
      ...data,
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
  await entries()
    .doc(id)
    .update(defined({ ...data, updatedAt: FieldValue.serverTimestamp() }));
}

export async function deleteEntry(id: string): Promise<void> {
  await entries().doc(id).delete();
}
