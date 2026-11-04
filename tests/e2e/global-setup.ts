// Creates the e2e accounts in the Auth EMULATOR (never production) with fresh passwords.
import { randomBytes } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { initAdmin } from '../../src/lib/server/admin-init';

export const E2E_EDITOR_EMAIL = 'e2e-editor@example.test';
/** Separate editor for the logout test: logout revokes ALL of that user's sessions. */
export const E2E_LOGOUT_EMAIL = 'e2e-logout@example.test';
/** An account WITHOUT the editor claim, e.g. someone who signed up via the public API key. */
export const E2E_OUTSIDER_EMAIL = 'e2e-outsider@example.test';
/** One account per team member, to prove each logs in separately (names prefixed: never the real accounts). */
export const E2E_TEAM = [
  { email: 'e2e-ian@example.test', fullName: 'E2E Ian', thesisRole: 'Development' },
  { email: 'e2e-luna@example.test', fullName: 'E2E Luna', thesisRole: 'UX' },
  { email: 'e2e-indi@example.test', fullName: 'E2E Indi', thesisRole: 'Design' },
] as const;

async function upsert(email: string, password: string, displayName: string): Promise<string> {
  const auth = getAuth();
  const existing = await auth.getUserByEmail(email).catch(() => null);
  if (existing) {
    await auth.updateUser(existing.uid, { password, displayName });
    return existing.uid;
  }
  return (await auth.createUser({ email, password, displayName })).uid;
}

export default async function globalSetup() {
  initAdmin({
    projectId: process.env.PUBLIC_FIREBASE_PROJECT_ID ?? 'architect-at-work',
    useEmulators: true,
  });
  const password = randomBytes(12).toString('base64url');

  for (const { email, fullName, thesisRole } of [
    { email: E2E_EDITOR_EMAIL, fullName: 'E2E Editor', thesisRole: 'Development' },
    { email: E2E_LOGOUT_EMAIL, fullName: 'E2E Logout', thesisRole: 'Development' },
    ...E2E_TEAM,
  ]) {
    const uid = await upsert(email, password, 'E2E');
    await getAuth().setCustomUserClaims(uid, { role: 'editor' });
    await getFirestore().doc(`users/${uid}`).set(
      {
        displayName: 'E2E',
        fullName,
        thesisRole,
        role: 'editor',
        initials: 'E2',
        color: 'ian',
        active: false, // hidden from pickers and the team section
        order: 999,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }

  const outsiderUid = await upsert(E2E_OUTSIDER_EMAIL, password, 'Outsider');
  await getAuth().setCustomUserClaims(outsiderUid, null);

  process.env.E2E_PASSWORD = password;
}
