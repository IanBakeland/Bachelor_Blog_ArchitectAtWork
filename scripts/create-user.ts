// Create (or update) an editor account. Idempotent: re-running updates, never duplicates.
//
//   npx tsx --env-file=.env scripts/create-user.ts --email ian@example.com --name Ian \
//     --full-name "Ian Bakeland" --thesis-role Development [--color ian] [--prompt-password]
//
// Without --prompt-password a strong password is generated and printed ONCE.
// Existing accounts keep their password unless --reset-password is given.
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { FieldValue } from 'firebase-admin/firestore';
import { TEAM } from '../src/config/team';
import { auth, db, printTarget } from './lib/admin';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    'full-name': { type: 'string' },
    'thesis-role': { type: 'string' },
    role: { type: 'string', default: 'editor' },
    color: { type: 'string' },
    'prompt-password': { type: 'boolean', default: false },
    'reset-password': { type: 'boolean', default: false },
  },
});

const email = values.email?.trim().toLowerCase();
const displayName = values.name?.trim();
const fullName = values['full-name']?.trim();
const thesisRole = values['thesis-role']?.trim();
if (!email || !displayName || !fullName || !thesisRole) {
  console.error('Required: --email --name --full-name --thesis-role');
  process.exit(1);
}
if (values.role !== 'editor') {
  console.error('Only --role editor exists (AGENTS.md §1).');
  process.exit(1);
}

const team = TEAM.findIndex((m) => m.displayName.toLowerCase() === displayName.toLowerCase());
const color = values.color ?? TEAM[team]?.color ?? 'ian';
const initials = fullName
  .split(/\s+/)
  .filter((w) => /^\p{Lu}/u.test(w))
  .map((w) => w[0])
  .join('')
  .slice(0, 2);

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY)
      return reject(new Error('No terminal for a password prompt; leave out --prompt-password.'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
      stdout.write('\n');
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return (finish(), resolve(value));
        if (ch === '\u0003') return (finish(), process.exit(130));
        value = ch === '\u007f' ? value.slice(0, -1) : value + ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function choosePassword(): Promise<{ password: string; generated: boolean }> {
  if (!values['prompt-password'])
    return { password: randomBytes(15).toString('base64url'), generated: true };
  const password = await promptHidden('Password (min 10 chars): ');
  if (password.length < 10) throw new Error('Password too short (min 10 characters).');
  return { password, generated: false };
}

printTarget();

const existing = await auth.getUserByEmail(email).catch(() => null);
let uid: string;
let shownPassword: string | null = null;

if (existing) {
  uid = existing.uid;
  const update: { displayName: string; password?: string } = { displayName };
  if (values['reset-password']) {
    const { password, generated } = await choosePassword();
    update.password = password;
    if (generated) shownPassword = password;
  }
  await auth.updateUser(uid, update);
  console.log(
    `Updated existing account ${email} (${uid})${update.password ? ', password reset' : ', password unchanged'}.`,
  );
} else {
  const { password, generated } = await choosePassword();
  const created = await auth.createUser({ email, password, displayName, emailVerified: true });
  uid = created.uid;
  if (generated) shownPassword = password;
  console.log(`Created account ${email} (${uid}).`);
}

await auth.setCustomUserClaims(uid, { role: 'editor' });

const ref = db.doc(`users/${uid}`);
const snap = await ref.get();
await ref.set(
  {
    displayName,
    fullName,
    thesisRole,
    role: 'editor',
    initials,
    color,
    active: true,
    order: team >= 0 ? team : 99,
    updatedAt: FieldValue.serverTimestamp(),
    ...(snap.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
  },
  { merge: true },
);
console.log(`users/${uid} ${snap.exists ? 'updated' : 'created'}. Role claim: editor.`);

if (shownPassword) {
  console.log(
    `\nPassword (shown once, not stored anywhere): ${shownPassword}\nShare it privately and ask them to change it via "Forgot password".`,
  );
}
process.exit(0);
