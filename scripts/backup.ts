// Dump every Firestore collection to backups/<date>/<collection>.json (read-only).
// `gcloud firestore export` needs the Blaze plan; this project stays on Spark.
//   npx tsx scripts/backup.ts            # with FIREBASE_SERVICE_ACCOUNT_BASE64 exported → production
//   npx tsx --env-file=.env scripts/backup.ts   # emulator
// Timestamps are written as { _seconds, _nanoseconds }. Images live in Vercel Blob, not here.
import { mkdirSync, writeFileSync } from 'node:fs';
import { db, printTarget } from './lib/admin';

printTarget();
const dir = `backups/${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}`;
mkdirSync(dir, { recursive: true });

for (const col of await db.listCollections()) {
  const snap = await col.get();
  const docs = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  writeFileSync(`${dir}/${col.id}.json`, JSON.stringify(docs, null, 2) + '\n');
  console.log(`${col.id}: ${snap.size} docs`);
}
console.log(`Saved to ${dir}/`);
process.exit(0);
