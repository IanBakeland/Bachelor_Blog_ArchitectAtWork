// Remove the due date from every overdue task (not done, due date before today).
// Done tasks and the due-date feature itself are untouched.
//
//   npx tsx --env-file=.env scripts/clear-overdue-dates.ts            # emulator, list only
//   npx tsx scripts/clear-overdue-dates.ts --apply                    # production (see README), for real
//
// updatedAt is bumped, so re-running the Notion migration skips these tasks and keeps the dates gone.
import { FieldValue } from 'firebase-admin/firestore';
import type { TaskStatus } from '../src/config/statuses';
import { isOverdue } from '../src/lib/planning/tasks';
import { today } from '../src/lib/time/dates';
import { db, printTarget } from './lib/admin';

printTarget();
const apply = process.argv.includes('--apply');
const now = today();
const snap = await db.collection('tasks').get();
const overdue = snap.docs.filter((d) =>
  isOverdue(
    { dueDate: d.get('dueDate') as string | undefined, status: d.get('status') as TaskStatus },
    now,
  ),
);

for (const d of overdue) console.log(`${d.get('dueDate')}  ${d.get('title')}`);
console.log(`\n${overdue.length} overdue of ${snap.size} tasks (today ${now}).`);

if (!apply) {
  console.log('Nothing changed. Add --apply to remove these due dates.');
} else if (overdue.length) {
  const batch = db.batch();
  for (const d of overdue)
    batch.update(d.ref, { dueDate: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  console.log(`Removed ${overdue.length} due dates.`);
}
