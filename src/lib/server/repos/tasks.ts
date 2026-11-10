import { FieldValue } from 'firebase-admin/firestore';
import type { Task } from '../../models';
import { db } from '../firebase-admin';
import { defined, fromDoc } from './convert';

const tasks = () => db.collection('tasks');

/** Small collection: load all, sort/filter in the page or island. */
export async function listTasks(): Promise<Task[]> {
  return (await tasks().get()).docs.map((d) => fromDoc<Task>(d));
}

export async function listTasksForPost(postId: string): Promise<Task[]> {
  return (await tasks().where('relatedPostId', '==', postId).get()).docs.map((d) =>
    fromDoc<Task>(d),
  );
}

export async function getTask(id: string): Promise<Task | null> {
  const snap = await tasks().doc(id).get();
  return snap.exists ? fromDoc<Task>(snap) : null;
}

type TaskWrite = Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'source'>;

export async function createTask(data: TaskWrite): Promise<string> {
  const ref = tasks().doc();
  await ref.create(
    defined({
      ...data,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }),
  );
  return ref.id;
}

/** Optional fields that must be removed (not kept) when cleared in the dialog. */
const CLEARABLE = [
  'category',
  'dueDate',
  'startDate',
  'relatedPostId',
  'estimatedMinutes',
  'week',
] as const;

export async function updateTask(
  id: string,
  data: Partial<Omit<TaskWrite, 'createdBy'>>,
): Promise<void> {
  const cleared = Object.fromEntries(
    CLEARABLE.filter((k) => k in data && data[k] === undefined).map((k) => [
      k,
      FieldValue.delete(),
    ]),
  );
  await tasks()
    .doc(id)
    .update({ ...defined(data), ...cleared, updatedAt: FieldValue.serverTimestamp() });
}

export async function deleteTask(id: string): Promise<void> {
  await tasks().doc(id).delete();
}
