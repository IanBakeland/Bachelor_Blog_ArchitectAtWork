// Sync team metadata from src/config/team.ts onto existing users/{uid} docs.
// Idempotent, no passwords. Accounts themselves are made with create-user.ts.
//   npx tsx --env-file=.env scripts/seed-team.ts
import { FieldValue } from 'firebase-admin/firestore';
import { TEAM } from '../src/config/team';
import { db, printTarget } from './lib/admin';

printTarget();

const users = await db.collection('users').get();
let updated = 0;
for (const [order, member] of TEAM.entries()) {
  const doc = users.docs.find(
    (d) => String(d.get('displayName')).toLowerCase() === member.displayName.toLowerCase(),
  );
  if (!doc) {
    console.log(`- ${member.displayName}: no account yet (run create-user.ts first)`);
    continue;
  }
  await doc.ref.set(
    {
      fullName: member.fullName,
      thesisRole: member.thesisRole,
      initials: member.initials,
      color: member.color,
      order,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  updated++;
  console.log(`- ${member.displayName}: synced (users/${doc.id})`);
}
console.log(`${updated}/${TEAM.length} profiles synced.`);
process.exit(0);
