// Admin SDK for scripts: reads process.env (load it with `tsx --env-file=.env`).
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initAdmin } from '../../src/lib/server/admin-init';

const projectId = process.env.PUBLIC_FIREBASE_PROJECT_ID ?? 'architect-at-work';
const useEmulators =
  process.env.USE_FIREBASE_EMULATORS === 'true' || Boolean(process.env.FIRESTORE_EMULATOR_HOST);

const app = initAdmin({
  projectId,
  useEmulators,
  serviceAccountBase64: process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
});

export const auth = getAuth(app);
export const db = getFirestore(app);

/** Always say where we're writing before we write. */
export function printTarget(): void {
  console.log(
    useEmulators
      ? `Target: EMULATOR (project ${projectId})`
      : `Target: PRODUCTION project ${projectId}`,
  );
}
