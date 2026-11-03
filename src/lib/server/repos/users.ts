import { FieldValue } from 'firebase-admin/firestore';
import type { User } from '../../models';
import { db } from '../firebase-admin';
import { fromDoc } from './convert';

const users = () => db.collection('users');

export async function getUser(uid: string): Promise<User | null> {
  const snap = await users().doc(uid).get();
  return snap.exists ? fromDoc<User>(snap) : null;
}

/** Everyone, including inactive members: for showing names on old posts and entries. */
export async function listUsers(): Promise<User[]> {
  return (await users().get()).docs.map((d) => fromDoc<User>(d)).sort((a, b) => a.order - b.order);
}

/** Active team members in display order (homepage, pickers). */
export async function listActiveUsers(): Promise<User[]> {
  const snap = await users().where('active', '==', true).get();
  return snap.docs.map((d) => fromDoc<User>(d)).sort((a, b) => a.order - b.order);
}

export async function updateUserPhoto(uid: string, photoUrl: string | null): Promise<void> {
  await users()
    .doc(uid)
    .update({ photoUrl: photoUrl ?? FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
}
