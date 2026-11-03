import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { PUBLIC_FIREBASE_PROJECT_ID, USE_FIREBASE_EMULATORS } from 'astro:env/client';
import { FIREBASE_SERVICE_ACCOUNT_BASE64 } from 'astro:env/server';
import { initAdmin } from './admin-init';

const app = initAdmin({
  projectId: PUBLIC_FIREBASE_PROJECT_ID,
  useEmulators: USE_FIREBASE_EMULATORS,
  serviceAccountBase64: FIREBASE_SERVICE_ACCOUNT_BASE64,
});

export const adminAuth = getAuth(app);
export const db = getFirestore(app);
