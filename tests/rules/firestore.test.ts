import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

// Runs against the Firestore emulator (npm run test:rules). Separate demo project,
// so it never touches dev data.
let env: RulesTestEnvironment;

const EDITOR = 'editor-uid';
const OTHER_EDITOR = 'other-editor-uid';

const editorDb = (uid = EDITOR) =>
  env.authenticatedContext(uid, { role: 'editor' }).firestore() as unknown as Firestore;
const outsiderDb = () =>
  env.authenticatedContext('outsider-uid').firestore() as unknown as Firestore; // signed in, no role
const anonDb = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const post = (over: Record<string, unknown> = {}) => ({
  title: 'Stakeholder analysis',
  slug: 'stakeholder-analysis',
  excerpt: 'Who is involved',
  content: { type: 'doc', content: [] },
  contentMarkdown: '',
  searchText: 'stakeholder analysis',
  category: 'ux',
  tagIds: [],
  authorId: EDITOR,
  contributorIds: [],
  status: 'draft',
  aiUsed: false,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  updatedBy: EDITOR,
  ...over,
});

const task = (over: Record<string, unknown> = {}) => ({
  title: 'Desk research',
  description: '',
  status: 'not_started',
  assigneeIds: [EDITOR],
  tagIds: [],
  order: 1,
  createdBy: EDITOR,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...over,
});

/** An entry from before `userIds` existed: one `userId` only. */
const legacyEntry = () => {
  const { userIds, ...rest } = entry();
  void userIds;
  return rest;
};

const entry = (over: Record<string, unknown> = {}) => ({
  userIds: [EDITOR],
  userId: EDITOR,
  date: '2026-11-03',
  durationMinutes: 90,
  description: 'Interviews',
  createdBy: EDITOR,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...over,
});

const tag = (over: Record<string, unknown> = {}) => ({
  name: 'Pitch deck',
  slug: 'pitch-deck',
  color: 'sand',
  createdBy: EDITOR,
  createdAt: serverTimestamp(),
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-architect-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    const now = Timestamp.now();
    await setDoc(doc(db, `users/${EDITOR}`), {
      displayName: 'Ian',
      role: 'editor',
      initials: 'IB',
      color: 'ian',
      updatedAt: now,
    });
    await setDoc(doc(db, `users/${OTHER_EDITOR}`), {
      displayName: 'Luna',
      role: 'editor',
      initials: 'LB',
      color: 'luna',
      updatedAt: now,
    });
    await setDoc(doc(db, 'posts/published'), {
      ...post({ slug: 'published', status: 'published', publishedAt: now }),
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'posts/draft'), {
      ...post({ slug: 'draft' }),
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'tasks/t1'), { ...task(), createdAt: now, updatedAt: now });
    // e1 has the old shape: one `userId`, no `userIds`.
    await setDoc(doc(db, 'timeEntries/e1'), { ...legacyEntry(), createdAt: now, updatedAt: now });
    await setDoc(doc(db, 'tags/pitch-deck'), { ...tag(), createdAt: now });
  });
});

describe('default deny', () => {
  it('unknown collections are closed for everyone', async () => {
    await assertFails(getDoc(doc(anonDb(), 'secrets/x')));
    await assertFails(setDoc(doc(editorDb(), 'secrets/x'), { a: 1 }));
  });
});

describe('users', () => {
  it('profiles are public', async () => {
    await assertSucceeds(getDoc(doc(anonDb(), `users/${EDITOR}`)));
  });
  it('an editor can change only their own photo', async () => {
    await assertSucceeds(
      updateDoc(doc(editorDb(), `users/${EDITOR}`), {
        photoUrl: 'https://x/a.png',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(editorDb(), `users/${OTHER_EDITOR}`), {
        photoUrl: 'https://x/a.png',
        updatedAt: serverTimestamp(),
      }),
    );
  });
  it('nobody can change roles or create profiles from the client', async () => {
    await assertFails(
      updateDoc(doc(editorDb(), `users/${EDITOR}`), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(setDoc(doc(editorDb(), 'users/new'), { displayName: 'X' }));
    await assertFails(
      updateDoc(doc(anonDb(), `users/${EDITOR}`), { photoUrl: 'x', updatedAt: serverTimestamp() }),
    );
  });
});

describe('posts', () => {
  it('visitors read published posts but not drafts', async () => {
    await assertSucceeds(getDoc(doc(anonDb(), 'posts/published')));
    await assertFails(getDoc(doc(anonDb(), 'posts/draft')));
    await assertFails(getDoc(doc(outsiderDb(), 'posts/draft')));
  });
  it('visitor list queries must filter on published', async () => {
    await assertSucceeds(
      getDocs(query(collection(anonDb(), 'posts'), where('status', '==', 'published'))),
    );
    await assertFails(getDocs(collection(anonDb(), 'posts')));
  });
  it('editors read drafts', async () => {
    await assertSucceeds(getDoc(doc(editorDb(), 'posts/draft')));
  });
  it('an editor creates a valid post as themselves', async () => {
    await assertSucceeds(setDoc(doc(editorDb(), 'posts/new'), post({ slug: 'new' })));
  });
  it('the category is optional (e.g. a coach meeting)', async () => {
    const uncategorised: Record<string, unknown> = post({ slug: 'meeting' });
    delete uncategorised.category;
    await assertSucceeds(setDoc(doc(editorDb(), 'posts/meeting'), uncategorised));
  });
  it('rejects impersonation, bad enums, missing publish date and unknown fields', async () => {
    const db = editorDb();
    await assertFails(setDoc(doc(db, 'posts/a'), post({ authorId: OTHER_EDITOR })));
    await assertFails(setDoc(doc(db, 'posts/b'), post({ category: 'marketing' })));
    await assertFails(setDoc(doc(db, 'posts/c'), post({ status: 'archived' })));
    await assertFails(setDoc(doc(db, 'posts/d'), post({ status: 'published' })));
    await assertFails(setDoc(doc(db, 'posts/e'), post({ isAdmin: true })));
    await assertFails(setDoc(doc(db, 'posts/f'), post({ slug: 'Not A Slug' })));
    await assertFails(setDoc(doc(db, 'posts/g'), post({ title: '' })));
    await assertFails(setDoc(doc(db, 'posts/h'), post({ aiUsed: 'yes' })));
  });
  it('visitors and non-editors cannot write', async () => {
    await assertFails(setDoc(doc(anonDb(), 'posts/x'), post()));
    await assertFails(
      setDoc(
        doc(outsiderDb(), 'posts/x'),
        post({ authorId: 'outsider-uid', updatedBy: 'outsider-uid' }),
      ),
    );
    await assertFails(deleteDoc(doc(anonDb(), 'posts/published')));
  });
  it('authorId and createdAt are immutable; other editors may edit', async () => {
    const other = editorDb(OTHER_EDITOR);
    await assertSucceeds(
      updateDoc(doc(other, 'posts/draft'), {
        title: 'Edited',
        updatedBy: OTHER_EDITOR,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(other, 'posts/draft'), {
        authorId: OTHER_EDITOR,
        updatedBy: OTHER_EDITOR,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(editorDb(), 'posts/draft'), {
        createdAt: serverTimestamp(),
        updatedBy: EDITOR,
        updatedAt: serverTimestamp(),
      }),
    );
  });
  it('editors can delete', async () => {
    await assertSucceeds(deleteDoc(doc(editorDb(), 'posts/draft')));
  });
});

describe('tasks', () => {
  it('are public to read', async () => {
    await assertSucceeds(getDocs(collection(anonDb(), 'tasks')));
  });
  it('editors create valid tasks; enums, dates and creator are checked', async () => {
    const db = editorDb();
    await assertSucceeds(
      setDoc(
        doc(db, 'tasks/new'),
        task({
          dueDate: '2026-11-10',
          week: '2026-11-09',
          category: 'design',
          estimatedMinutes: 60,
        }),
      ),
    );
    await assertFails(setDoc(doc(db, 'tasks/a'), task({ status: 'blocked' })));
    await assertFails(setDoc(doc(db, 'tasks/b'), task({ dueDate: '10/11/2026' })));
    await assertFails(setDoc(doc(db, 'tasks/w'), task({ week: 46 })));
    await assertFails(setDoc(doc(db, 'tasks/c'), task({ createdBy: OTHER_EDITOR })));
    await assertFails(setDoc(doc(db, 'tasks/d'), task({ estimatedMinutes: -5 })));
    await assertFails(setDoc(doc(anonDb(), 'tasks/e'), task()));
  });
  it('status can move; createdBy cannot', async () => {
    const db = editorDb(OTHER_EDITOR);
    await assertSucceeds(
      updateDoc(doc(db, 'tasks/t1'), { status: 'done', updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(doc(db, 'tasks/t1'), { createdBy: OTHER_EDITOR, updatedAt: serverTimestamp() }),
    );
  });
});

describe('timeEntries', () => {
  it('are public to read', async () => {
    await assertSucceeds(getDoc(doc(anonDb(), 'timeEntries/e1')));
  });
  it('validate duration, date and that the person exists', async () => {
    const db = editorDb();
    await assertSucceeds(
      setDoc(
        doc(db, 'timeEntries/new'),
        entry({ userIds: [OTHER_EDITOR], userId: OTHER_EDITOR, category: 'ux' }),
      ),
    );
    await assertFails(setDoc(doc(db, 'timeEntries/a'), entry({ durationMinutes: 0 })));
    await assertFails(setDoc(doc(db, 'timeEntries/b'), entry({ durationMinutes: 1441 })));
    await assertFails(setDoc(doc(db, 'timeEntries/c'), entry({ durationMinutes: 1.5 })));
    await assertFails(
      setDoc(doc(db, 'timeEntries/d'), entry({ userIds: ['ghost'], userId: 'ghost' })),
    );
    await assertFails(setDoc(doc(db, 'timeEntries/e'), entry({ date: '2026-11-3' })));
    await assertFails(setDoc(doc(db, 'timeEntries/f'), entry({ createdBy: OTHER_EDITOR })));
    await assertFails(setDoc(doc(anonDb(), 'timeEntries/g'), entry()));
  });
  it('one entry can hold several people, all real and listed once', async () => {
    const db = editorDb();
    await assertSucceeds(
      setDoc(doc(db, 'timeEntries/both'), entry({ userIds: [EDITOR, OTHER_EDITOR] })),
    );
    await assertFails(setDoc(doc(db, 'timeEntries/h'), entry({ userIds: [EDITOR, 'ghost'] })));
    await assertFails(setDoc(doc(db, 'timeEntries/i'), entry({ userIds: [EDITOR, EDITOR] })));
    await assertFails(setDoc(doc(db, 'timeEntries/j'), entry({ userIds: [] })));
    // userId must be the first person (kept for older code).
    await assertFails(setDoc(doc(db, 'timeEntries/k'), entry({ userIds: [OTHER_EDITOR, EDITOR] })));
    // New writes need userIds.
    await assertFails(setDoc(doc(db, 'timeEntries/l'), legacyEntry()));
  });
  it('an old single-person entry can be edited into a shared one', async () => {
    await assertSucceeds(
      updateDoc(doc(editorDb(), 'timeEntries/e1'), {
        userIds: [EDITOR, OTHER_EDITOR],
        userId: EDITOR,
        updatedAt: serverTimestamp(),
      }),
    );
  });
  it('editors can delete; visitors cannot', async () => {
    await assertFails(deleteDoc(doc(anonDb(), 'timeEntries/e1')));
    await assertSucceeds(deleteDoc(doc(editorDb(), 'timeEntries/e1')));
  });
});

describe('tags', () => {
  it('are public to read', async () => {
    await assertSucceeds(getDocs(collection(anonDb(), 'tags')));
  });
  it('doc id must equal the slug, colour from the palette', async () => {
    const db = editorDb();
    await assertSucceeds(
      setDoc(doc(db, 'tags/research'), tag({ name: 'Research', slug: 'research', color: 'sage' })),
    );
    await assertFails(setDoc(doc(db, 'tags/other'), tag({ slug: 'research' })));
    await assertFails(setDoc(doc(db, 'tags/x'), tag({ slug: 'x', color: 'neon' })));
    await assertFails(setDoc(doc(db, 'tags/Bad Id'), tag({ slug: 'Bad Id' })));
    await assertFails(setDoc(doc(anonDb(), 'tags/y'), tag({ slug: 'y' })));
  });
  it('renaming keeps slug and creator', async () => {
    const db = editorDb(OTHER_EDITOR);
    await assertSucceeds(updateDoc(doc(db, 'tags/pitch-deck'), { name: 'Pitch Deck' }));
    await assertFails(updateDoc(doc(db, 'tags/pitch-deck'), { createdBy: OTHER_EDITOR }));
  });
});
