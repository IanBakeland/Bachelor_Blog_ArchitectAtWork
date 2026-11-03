// Writes and reads one doc through the Admin SDK against the emulator.
// Run: npm run smoke (starts the emulators, runs this, stops them).
import { getFirestore } from 'firebase-admin/firestore';
import { initAdmin } from '../src/lib/server/admin-init';

const db = getFirestore(initAdmin({ projectId: 'architect-at-work', useEmulators: true }));
const ref = db.doc('_smoke/check');
const written = { ok: true, at: new Date().toISOString() };

await ref.set(written);
const read = (await ref.get()).data();
await ref.delete();

if (read?.at !== written.at) {
  console.error('Smoke test FAILED', { written, read });
  process.exit(1);
}
console.log('Smoke test passed: wrote and read', read);
