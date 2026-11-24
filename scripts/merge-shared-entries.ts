// One-off: merge old per-person copies of one shared session into a single shared time entry.
// Merges only entries with the same day, description (ignoring case/spaces), duration, post, task
// and category, each for a different person. Near matches are listed, never merged.
// The oldest entry of a group is kept and gets everyone's userIds; the copies are deleted.
// Hours per person stay exactly the same (checked before and after). Re-running finds nothing new.
//
//   npx tsx --env-file=.env scripts/merge-shared-entries.ts           # emulator, report only
//   npx tsx scripts/merge-shared-entries.ts                           # production, report only
//   npx tsx scripts/merge-shared-entries.ts --apply                   # production, for real
//
// --apply first saves every touched entry to backups/merge-shared-entries-<time>.json.
// Undo: write those docs back (same IDs) with the Admin SDK.
import { mkdirSync, writeFileSync } from 'node:fs';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db, printTarget } from './lib/admin';
import {
  applyGroups,
  findSharedGroups,
  minutesPerPerson,
  type MergeEntry,
} from './lib/shared-entries';

printTarget();
const apply = process.argv.includes('--apply');

const [entrySnap, userSnap] = await Promise.all([
  db.collection('timeEntries').get(),
  db.collection('users').get(),
]);
const names = new Map(userSnap.docs.map((d) => [d.id, String(d.get('displayName') ?? d.id)]));
const who = (ids: string[]) => ids.map((id) => names.get(id) ?? id).join(' + ');

const toEntry = (d: FirebaseFirestore.QueryDocumentSnapshot): MergeEntry => {
  const data = d.data();
  const ids = data.userIds as string[] | undefined;
  return {
    id: d.id,
    userIds: ids?.length ? ids : [String(data.userId)],
    date: String(data.date),
    durationMinutes: Number(data.durationMinutes),
    description: String(data.description ?? ''),
    ...(data.postId ? { postId: String(data.postId) } : {}),
    ...(data.taskId ? { taskId: String(data.taskId) } : {}),
    ...(data.category ? { category: String(data.category) } : {}),
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0,
  };
};
const entries = entrySnap.docs.map(toEntry);
const { groups, skipped } = findSharedGroups(entries);

const hm = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
console.log(`\n${entries.length} entries, ${groups.length} groups to merge\n`);
for (const g of groups)
  console.log(
    `MERGE ${g.keep.date} · ${hm(g.keep.durationMinutes)} · "${g.keep.description}" · ${who(g.userIds)}` +
      ` (${g.remove.length + 1} → 1, keep ${g.keep.id})`,
  );
if (skipped.length) console.log('\nNot merged (near matches):');
for (const s of skipped)
  console.log(`SKIP  ${s.date} · "${s.description}" · ${s.ids.length} entries: ${s.reason}`);

// Totals per person must not change.
const before = minutesPerPerson(entries);
const expected = minutesPerPerson(applyGroups(entries, groups));
const same = (a: Record<string, number>, b: Record<string, number>) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
if (!same(before, expected)) throw new Error('Totals would change; nothing written.');
console.log(
  `\nHours per person (unchanged): ${Object.entries(before)
    .map(([id, m]) => `${names.get(id) ?? id} ${hm(m)}`)
    .join(', ')}`,
);

if (!apply || groups.length === 0) {
  console.log(apply ? '\nNothing to merge.' : '\nReport only. Add --apply to merge.');
  process.exit(0);
}

// Backup of every doc this run touches, then one batch (all or nothing; max 500 writes).
const touched = new Set(groups.flatMap((g) => [g.keep.id, ...g.remove.map((e) => e.id)]));
mkdirSync('backups', { recursive: true });
const file = `backups/merge-shared-entries-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(
  file,
  JSON.stringify(
    Object.fromEntries(
      entrySnap.docs.filter((d) => touched.has(d.id)).map((d) => [d.id, d.data()]),
    ),
    null,
    2,
  ) + '\n',
);
console.log(`\nBackup: ${file}`);

if (touched.size > 500) throw new Error('More than 500 writes; split the run.');
const batch = db.batch();
for (const g of groups) {
  batch.update(db.doc(`timeEntries/${g.keep.id}`), {
    userIds: g.userIds,
    userId: g.userIds[0],
    updatedAt: FieldValue.serverTimestamp(),
  });
  for (const e of g.remove) batch.delete(db.doc(`timeEntries/${e.id}`));
}
await batch.commit();

// Verify against what is stored now.
const after = minutesPerPerson((await db.collection('timeEntries').get()).docs.map(toEntry));
if (!same(before, after)) {
  console.error('Totals changed after the merge! Restore from', file);
  process.exit(1);
}
console.log(`Merged ${groups.length} groups. Hours per person verified unchanged.`);
process.exit(0);
