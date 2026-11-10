// One-off: give tasks with a Notion "Week N" tag their planning week (project week N, see
// SITE.projectStart). Tasks that already have a week are skipped; tags are kept. With several
// week tags the latest one wins (the task was carried over to that week).
//
//   npx tsx --env-file=.env scripts/assign-task-weeks.ts            # emulator, list only
//   npx tsx scripts/assign-task-weeks.ts --apply                    # production (see README), for real
//
// updatedAt is bumped, so re-running the Notion migration skips these tasks and keeps the week.
import { FieldValue } from 'firebase-admin/firestore';
import { SITE } from '../src/config/site';
import { formatWeekRange } from '../src/lib/time/dates';
import { addDays, weekStart } from '../src/lib/time/weeks';
import { db, printTarget } from './lib/admin';

printTarget();
const apply = process.argv.includes('--apply');

/** "Week 3", "week3", "WEEK 03" → 3. */
const weekOfTag = (name: string): number | undefined => {
  const m = /^\s*week\s*0*(\d{1,2})\s*$/i.exec(name);
  return m ? Number(m[1]) : undefined;
};

const [tags, tasks] = await Promise.all([
  db.collection('tags').get(),
  db.collection('tasks').get(),
]);
const weekByTag = new Map<string, number>();
for (const t of tags.docs) {
  const n = weekOfTag(String(t.get('name')));
  if (n && n >= 1) weekByTag.set(t.id, n);
}
console.log(`Week tags: ${[...weekByTag.values()].sort((a, b) => a - b).join(', ') || 'none'}\n`);

const first = weekStart(SITE.projectStart);
const updates: { ref: FirebaseFirestore.DocumentReference; week: string }[] = [];
for (const d of tasks.docs) {
  const ids = (d.get('tagIds') as string[] | undefined) ?? [];
  const n = Math.max(0, ...ids.map((id) => weekByTag.get(id) ?? 0));
  if (!n) continue;
  const title = String(d.get('title'));
  if (d.get('week')) {
    console.log(`  skip (has week ${d.get('week')})  ${title}`);
    continue;
  }
  const week = addDays(first, 7 * (n - 1));
  console.log(`  Week ${n} (${formatWeekRange(week)})  ${title}`);
  updates.push({ ref: d.ref, week });
}
console.log(`\n${updates.length} of ${tasks.size} tasks get a week.`);

if (!apply) {
  console.log('Nothing changed. Add --apply to write these weeks.');
} else if (updates.length) {
  const batch = db.batch();
  for (const u of updates)
    batch.update(u.ref, { week: u.week, updatedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  console.log(`Set the week on ${updates.length} tasks.`);
}
process.exit(0);
