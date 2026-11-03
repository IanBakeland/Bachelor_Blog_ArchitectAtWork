import {
  Timestamp,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';

/** Deep-converts Firestore Timestamps to Dates so data can cross into islands. */
function plain(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  }
  return value;
}

/** Snapshot → domain object with `id`. The cast is the one trusted boundary: rules + actions validate writes. */
export function fromDoc<T extends { id: string }>(
  snap: DocumentSnapshot | QueryDocumentSnapshot,
): T {
  return { id: snap.id, ...(plain(snap.data()) as Omit<T, 'id'>) } as T;
}

/** Removes undefined values (Firestore rejects them). */
export function defined<T extends Record<string, unknown>>(data: T): Partial<T> {
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as Partial<T>;
}
