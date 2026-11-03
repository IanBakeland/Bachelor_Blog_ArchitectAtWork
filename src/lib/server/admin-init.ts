import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';

export interface AdminOptions {
  projectId: string;
  useEmulators: boolean;
  serviceAccountBase64?: string;
}

/**
 * Initialises the Firebase Admin app once. Shared by the Astro server
 * (values from astro:env) and by scripts/ (values from process.env).
 */
export function initAdmin({ projectId, useEmulators, serviceAccountBase64 }: AdminOptions): App {
  if (useEmulators) {
    // The Admin SDK picks these up automatically.
    process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
    // No Google Cloud metadata server locally; skip the lookup (and its warning).
    process.env.METADATA_SERVER_DETECTION ??= 'none';
  }
  const existing = getApps()[0];
  if (existing) return existing;
  if (useEmulators) return initializeApp({ projectId });
  if (!serviceAccountBase64) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_BASE64 is required when USE_FIREBASE_EMULATORS is false',
    );
  }
  const serviceAccount = JSON.parse(Buffer.from(serviceAccountBase64, 'base64').toString('utf8'));
  return initializeApp({ credential: cert(serviceAccount), projectId });
}
