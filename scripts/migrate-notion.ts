// Notion snapshot → Firestore (PLAN 6.3/6.4). Idempotent: doc IDs are notion-<pageId>.
//   npx tsx --env-file=.env scripts/migrate-notion.ts --dry-run     # nothing written or uploaded
//   npx tsx --env-file=.env scripts/migrate-notion.ts               # emulator (USE_FIREBASE_EMULATORS=true)
//   … --confirm-production                                          # required when the target is production
//   … --force                                                       # also overwrite docs edited on the platform
// Reads migration/notion-snapshot/ (files/ holds the downloaded originals). Report → migration/out/.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { put } from '@vercel/blob';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import type { JSONContent } from '@tiptap/core';
import { TAG_COLORS } from '../src/config/site';
import { fromMarkdown, toMarkdown } from '../src/lib/content/markdown';
import { toSearchText } from '../src/lib/content/search-text';
import { isValidDoc } from '../src/lib/content/validate';
import { slugify } from '../src/lib/slug';
import { defined } from '../src/lib/server/repos/convert';
import { db, printTarget } from './lib/admin';
import {
  NOTION_PEOPLE,
  POST_CATEGORY,
  POST_OVERRIDES,
  TASK_CATEGORY,
  TASK_STATUS,
  cleanNotes,
  cleanTitle,
  dayToDate,
  excerptFrom,
  notionToMarkdown,
  type FileRef,
} from './lib/notion';

const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run');
const FORCE = args.has('--force');
const SNAP = 'migration/notion-snapshot';
const OUT = 'migration/out';
const emulator =
  process.env.USE_FIREBASE_EMULATORS === 'true' || Boolean(process.env.FIRESTORE_EMULATOR_HOST);

printTarget();
if (!emulator && !DRY && !args.has('--confirm-production')) {
  console.error('Refusing to write to production without --confirm-production.');
  process.exit(1);
}
if (!DRY && !process.env.BLOB_READ_WRITE_TOKEN) {
  console.error('BLOB_READ_WRITE_TOKEN is missing (needed to re-upload images).');
  process.exit(1);
}

interface SnapPost {
  notionId: string;
  url: string;
  properties: {
    Name: string;
    Author: string[];
    Date: string | null;
    Topic: string[];
    Milestone: string | null;
    'AI used': boolean;
    'AI notes': string;
    'Planning tasks': string;
  };
  cover: { name: string } | null;
  content: string;
}
interface SnapTask {
  notionId: string;
  url: string;
  properties: {
    Task: string;
    Status: string;
    Owner: string[];
    Topic: string[];
    Milestone: string | null;
    Planned: { start: string | null; end: string | null };
    Week: string | null;
    Deviation: string;
  };
}

const readDir = <T>(dir: string): T[] =>
  readdirSync(join(SNAP, dir))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(SNAP, dir, f), 'utf8')) as T);

const report = {
  mode: DRY ? 'dry-run' : emulator ? 'emulator' : 'production',
  ranAt: new Date().toISOString(),
  counts: {} as Record<string, Record<string, number>>,
  docs: [] as { collection: string; id: string; title: string; action: string }[],
  warnings: [] as string[],
  dropped: [] as string[],
};
const count = (collection: string, action: string) => {
  const c = (report.counts[collection] ??= {});
  c[action] = (c[action] ?? 0) + 1;
};

// ---------- People ----------
const users = await db.collection('users').get();
const uidOf = (key: string): string | undefined =>
  users.docs.find((d) => String(d.get('displayName')).toLowerCase() === key)?.id;
const runner = uidOf('ian');
if (!runner) {
  console.error('No "Ian" user found. Create the accounts first (scripts/create-user.ts).');
  process.exit(1);
}
const personUid = (notionUser: string, where: string): string | undefined => {
  const key = NOTION_PEOPLE[notionUser];
  const uid = key && uidOf(key);
  if (!uid) report.warnings.push(`${where}: Notion user ${notionUser} has no platform account.`);
  return uid;
};

// ---------- Files (download already done into files/; re-upload to Vercel Blob) ----------
const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
async function upload(localName: string, pathname: string): Promise<string> {
  const local = join(SNAP, 'files', localName);
  if (!existsSync(local)) throw new Error(`Missing downloaded file ${local}`);
  if (DRY) return `dry-run://${pathname}`;
  const blob = await put(pathname, readFileSync(local), {
    access: 'public',
    addRandomSuffix: false, // deterministic path → re-running overwrites instead of duplicating
    allowOverwrite: true,
    contentType: MIME[extname(local).toLowerCase()],
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  return blob.url;
}
const fileName = (ref: string) => new URL(ref).searchParams.get('name') ?? 'file';

// ---------- Write with idempotency + edit protection ----------
const norm = (v: unknown): unknown =>
  v instanceof Timestamp
    ? v.toDate().toISOString()
    : v instanceof Date
      ? v.toISOString()
      : Array.isArray(v)
        ? v.map(norm)
        : v && typeof v === 'object'
          ? Object.fromEntries(
              Object.entries(v)
                .filter(([k]) => k !== 'importedAt')
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, val]) => [k, norm(val)]),
            )
          : v;

async function upsert(
  collection: string,
  id: string,
  title: string,
  data: Record<string, unknown>,
) {
  const ref = db.collection(collection).doc(id);
  const snap = await ref.get();
  const clean = defined(data);
  let action: string;
  if (!snap.exists) action = 'create';
  else {
    const existing = snap.data() ?? {};
    const same = Object.keys(clean).every(
      (k) => JSON.stringify(norm(existing[k])) === JSON.stringify(norm(clean[k])),
    );
    const imported = (existing.source as { importedAt?: Timestamp } | undefined)?.importedAt;
    const updated = existing.updatedAt as Timestamp | undefined;
    const editedHere = imported && updated && updated.toMillis() - imported.toMillis() > 5000;
    action = same
      ? 'unchanged'
      : editedHere && !FORCE
        ? 'skipped (edited on the platform)'
        : 'update';
  }
  count(collection, action);
  report.docs.push({ collection, id, title, action });
  if (DRY) {
    mkdirSync(join(OUT, 'dry-run', collection), { recursive: true });
    writeFileSync(join(OUT, 'dry-run', collection, `${id}.json`), JSON.stringify(clean, null, 2));
    return;
  }
  const now = FieldValue.serverTimestamp();
  const stamped = {
    ...clean,
    source: { ...(clean.source as object), importedAt: now },
    updatedAt: now,
  };
  if (action === 'create') await ref.create({ ...stamped, createdAt: now });
  else if (action === 'update') await ref.set(stamped, { merge: true });
}

// ---------- Tags ----------
const tagNames = new Map<string, string>(); // slug → name
const tagId = (name: string) => {
  const slug = slugify(name);
  tagNames.set(slug, name);
  return slug;
};

// ---------- Posts ----------
const posts = readDir<SnapPost>('posts');
const tasks = readDir<SnapTask>('tasks');
const postIdByTaskTitle = new Map<string, string>();
const postDocs: { id: string; title: string; data: Record<string, unknown> }[] = [];
const usedSlugs = new Set<string>();

for (const p of posts) {
  const id = `notion-${p.notionId}`;
  const props = p.properties;
  const title = cleanTitle(props.Name);
  if (!title && !p.content.trim()) {
    count('posts', 'skipped (blank page)');
    report.docs.push({
      collection: 'posts',
      id,
      title: '(untitled)',
      action: 'skipped (blank page)',
    });
    continue;
  }
  const o = POST_OVERRIDES[p.notionId] ?? {};
  const where = `Post "${title}"`;

  const uploads: Promise<void>[] = [];
  const urls = new Map<string, string>();
  let imageNo = 0;
  // First pass: collect files to upload (resolve is sync, so upload before converting).
  notionToMarkdown(p.content, p.url, (file: FileRef) => {
    if (file.kind === 'image') {
      imageNo++;
      const n = imageNo;
      uploads.push(
        upload(`${p.notionId}-image-${n}.png`, `posts/${id}/image-${n}.png`).then((u) => {
          urls.set(file.ref, u);
        }),
      );
    } else if (file.kind === 'pdf') {
      const name = fileName(file.ref);
      uploads.push(
        upload(`${p.notionId}-${name}`, `posts/${id}/${name}`).then((u) => {
          urls.set(file.ref, u);
        }),
      );
    }
    return null;
  });
  await Promise.all(uploads);
  const markdown = notionToMarkdown(p.content, p.url, (file) => urls.get(file.ref) ?? null);
  if (p.content.includes('<video'))
    report.warnings.push(`${where}: video replaced by a link to Notion (manual follow-up).`);
  if (p.content.includes('alt="figma"'))
    report.warnings.push(`${where}: Figma embed replaced by a link to Notion (manual follow-up).`);
  if (imageNo)
    report.warnings.push(
      `${where}: ${imageNo} image(s) got the nearest heading as alt text; check it in the editor.`,
    );

  const doc: JSONContent = fromMarkdown(markdown);
  if (!isValidDoc(doc)) throw new Error(`${where}: converted content is not a valid document`);

  const category =
    o.category ?? props.Topic.map((t) => POST_CATEGORY[t]).find((c) => c !== undefined);
  if (!category) throw new Error(`${where}: no category (add one to POST_OVERRIDES)`);
  const authorId = o.author
    ? uidOf(o.author)
    : props.Author[0] && personUid(props.Author[0], where);
  if (!authorId) throw new Error(`${where}: no author`);
  if (o.author) report.warnings.push(`${where}: no author in Notion → ${o.author} (approved).`);

  let slug = slugify(title) || 'post';
  for (let n = 2; usedSlugs.has(slug); n++) slug = `${slugify(title)}-${n}`;
  usedSlugs.add(slug);

  let cover: { url: string; path: string; alt: string } | undefined;
  if (p.cover) {
    const ext = extname(p.cover.name) || '.png';
    const path = `covers/${id}${ext}`;
    cover = { url: await upload(`${p.notionId}-cover${ext}`, path), path, alt: title };
  }

  const excerpt = excerptFrom(p.content);
  const planningTasks = props['Planning tasks'].trim();
  if (planningTasks) postIdByTaskTitle.set(planningTasks, id);

  postDocs.push({
    id,
    title,
    data: {
      title,
      slug,
      excerpt,
      content: doc,
      contentMarkdown: toMarkdown(doc),
      searchText: toSearchText(doc, title, excerpt),
      coverImage: cover,
      category,
      tagIds: props.Milestone ? [tagId(props.Milestone)] : [],
      authorId,
      contributorIds: [],
      status: o.status ?? 'published',
      publishedAt: props.Date ? dayToDate(props.Date) : undefined,
      aiUsed: props['AI used'],
      aiNotes: cleanNotes(props['AI notes']) || undefined,
      source: { type: 'notion', url: p.url, notionId: p.notionId },
      notionExtra: defined({ topics: props.Topic, planningTasks: planningTasks || undefined }),
      updatedBy: runner,
    },
  });
  if (!props.Date) report.warnings.push(`${where}: no date in Notion → no publication date.`);
}

// ---------- Tasks ----------
const taskDocs: { id: string; title: string; data: Record<string, unknown> }[] = [];
for (const t of tasks) {
  const id = `notion-${t.notionId}`;
  const props = t.properties;
  const title = cleanTitle(props.Task);
  const where = `Task "${title}"`;
  const status = TASK_STATUS[props.Status];
  if (!status) throw new Error(`${where}: unknown status ${props.Status}`);
  const category = props.Topic.map((x) => TASK_CATEGORY[x]).find((c) => c !== undefined);
  const tagIds = [
    ...props.Topic.filter((x) => !TASK_CATEGORY[x]).map(tagId),
    ...(props.Week ? [tagId(props.Week)] : []),
    ...(props.Milestone ? [tagId(props.Milestone)] : []),
  ];
  if (props.Deviation.trim())
    report.warnings.push(`${where}: Deviation "${props.Deviation}" kept in notionExtra.`);
  taskDocs.push({
    id,
    title,
    data: {
      title,
      description: '',
      status,
      assigneeIds: props.Owner.map((u) => personUid(u, where)).filter((u): u is string => !!u),
      category,
      tagIds,
      dueDate: props.Planned.start ?? undefined,
      relatedPostId: postIdByTaskTitle.get(title),
      source: { type: 'notion', url: t.url, notionId: t.notionId },
      notionExtra: defined({ topics: props.Topic, deviation: props.Deviation.trim() || undefined }),
      createdBy: runner,
    },
  });
}
// Column order: by due date, then title (fractional ordering keeps working afterwards).
for (const s of Object.values(TASK_STATUS)) {
  taskDocs
    .filter((d) => d.data.status === s)
    .sort(
      (a, b) =>
        String(a.data.dueDate).localeCompare(String(b.data.dueDate)) ||
        a.title.localeCompare(b.title),
    )
    .forEach((d, i) => (d.data.order = (i + 1) * 1000));
}

// ---------- Write ----------
const existingTags = await db.collection('tags').get();
let tagCount = existingTags.size;
for (const [slug, name] of [...tagNames].sort()) {
  const exists = existingTags.docs.some((d) => d.id === slug);
  count('tags', exists ? 'unchanged' : 'create');
  report.docs.push({
    collection: 'tags',
    id: slug,
    title: name,
    action: exists ? 'unchanged' : 'create',
  });
  if (exists || DRY) continue;
  await db.doc(`tags/${slug}`).create({
    name,
    slug,
    color: TAG_COLORS[tagCount++ % TAG_COLORS.length],
    createdBy: runner,
    createdAt: FieldValue.serverTimestamp(),
  });
}
for (const d of postDocs) await upsert('posts', d.id, d.title, d.data);
for (const d of taskDocs) await upsert('tasks', d.id, d.title, d.data);

report.dropped.push(
  'Blog "Planning" relation: empty in every row.',
  'Planning "Blog post" relation: empty in every row (Kick-off ↔ task linked by the "Planning tasks" title instead).',
  'Planning "Deviation": empty in every row.',
  'Root page team avatars (2 DiceBear URLs, 1 upload): members upload photos on /profile.',
  'Video IMG_0537_2.mov: not uploaded (images only); linked to the Notion page.',
);

// ---------- Report ----------
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, `report-${report.mode}.json`), JSON.stringify(report, null, 2) + '\n');
console.log(`\nMode: ${report.mode}`);
for (const [c, actions] of Object.entries(report.counts)) {
  console.log(
    `  ${c}: ${Object.entries(actions)
      .map(([a, n]) => `${n} ${a}`)
      .join(', ')}`,
  );
}
console.log(`  warnings: ${report.warnings.length}`);
report.warnings.forEach((w) => console.log(`   - ${w}`));
console.log(`Report: ${join(OUT, `report-${report.mode}.json`)}`);
process.exit(0);
