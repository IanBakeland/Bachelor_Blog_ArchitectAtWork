# Data model

Cloud Firestore, `(default)` database in `europe-west1`. The type sketch lives in AGENTS.md §4; this file adds the invariants, who writes what, and the indexes.

General rules:
- Users are referenced by **uid**, never by name.
- Timestamps are Firestore `Timestamp`. Calendar days (time entries, due/start dates) are `'YYYY-MM-DD'` strings in Europe/Brussels.
- All writes go through Astro Actions (Admin SDK). Server-controlled fields (`authorId`, `createdBy`, `updatedBy`, `createdAt`, `updatedAt`) are set by the server, never taken from the client.
- Migrated docs use ID `notion-<notionPageId>` and carry `source = { type: 'notion', url, notionId, importedAt }`.
- Fixed enums (`Category`, `PostStatus`, `TaskStatus`, `Role`) live in `src/config/*` and in the shared Zod schemas (`src/lib/validation`).

## Collections

### `users/{uid}` — public read

| Field | Type | Notes |
|---|---|---|
| displayName | string | "Ian" |
| fullName | string | "Ian Bakeland" |
| thesisRole | string | "Development" \| "UX" \| "Design". Label only; never used as a post category |
| role | `'editor'` | Mirrors the Auth custom claim |
| photoUrl? | string | Vercel Blob URL under `avatars/{uid}/` |
| initials | string | |
| color | string | Token name of the personal accent |
| active | boolean | Inactive users are hidden from pickers |
| order | number | Display order on the homepage |
| createdAt, updatedAt | Timestamp | |

- No email or other private data (doc is public).
- Written only by `scripts/create-user.ts` / `seed-team.ts` (Admin SDK). An editor may update only their own `photoUrl`.

### `posts/{postId}` — public read if `published`, editors read all

| Field | Type | Notes |
|---|---|---|
| title | string | Required, 1–200 chars |
| slug | string | Unique across posts, `[a-z0-9-]+` |
| excerpt | string | ≤ 300 chars |
| content | map | TipTap JSON, source of truth. Custom blocks: `figure`, `figmaEmbed` + `vimeoEmbed` (`url` = share link), `video` (`src` = Blob URL under `videos/`) |
| contentMarkdown | string | Derived on save |
| searchText | string | Derived: lowercased title + excerpt + body text |
| coverImage? | `{ url, path, alt }` | `path` = Blob pathname under `covers/` |
| attachments? | `{ url, path, name, size }[]` | Downloadable PDFs, max 5, each ≤ 25 MB, Blob pathname under `files/`; `url` must be our public Blob host; `name` = original file name; `size` in bytes. Missing on older posts = none |
| category? | Category | At most one: `ux` \| `design` \| `development`; empty for posts that fit none (e.g. a coach meeting) |
| tagIds | string[] | Tag doc IDs (= slugs) |
| authorId | uid | Set from the session on create, immutable |
| contributorIds | uid[] | Active users, may be empty, never contains `authorId` |
| status | `'draft'` \| `'published'` | |
| publishedAt? | Timestamp | Required when `published`; user-editable |
| aiUsed | boolean | AI disclosure, default `false`, shown on the post |
| aiNotes? | string | How AI was used |
| source? | map | Notion provenance |
| notionExtra? | map | Notion properties without a target field |
| createdAt, updatedAt | Timestamp | `createdAt` immutable |
| updatedBy | uid | Last editor |

Invariants:
- Drafts never appear on public pages, counts, search or exports.
- Slug uniqueness: Firestore has no unique constraint, so `createPost`/`updatePost` check `where('slug','==',x)` inside a transaction and append `-2`, `-3`… on conflict.
- Overview pages load metadata only (`select()` without `content`/`contentMarkdown`).

### `tasks/{taskId}` — public read

| Field | Type | Notes |
|---|---|---|
| title | string | Required |
| description | string | Plain text / short Markdown, may be empty |
| status | `'not_started'` \| `'in_progress'` \| `'done'` | Exactly these three |
| assigneeIds | uid[] | May be empty |
| category? | Category | |
| tagIds | string[] | Tag slugs |
| dueDate?, startDate? | `'YYYY-MM-DD'` | `startDate ≤ dueDate` when both set |
| week? | `'YYYY-MM-DD'` | Planning week: the Monday of the week the task is planned in (normalised server-side). Without it the due date's week is used |
| relatedPostId? | string | Post ID |
| estimatedMinutes? | integer > 0 | |
| order | number | Position within its status column (fractional ordering: insert between neighbours) |
| source?, notionExtra? | map | Notion provenance / leftovers |
| createdBy | uid | Server-set |
| createdAt, updatedAt | Timestamp | |

- Actual time spent is derived from `timeEntries` (`taskId`), never stored.
- Week view: a task shows in its `week` (fallback: due date's week). The current week also shows every unfinished task from an earlier week or without a week (carry-over, derived, never written).

### `timeEntries/{entryId}` — public read

| Field | Type | Notes |
|---|---|---|
| userIds | uid[] | Everyone who did this work together (1–5, unique); defaults to the logged-in editor. Each person is credited the full `durationMinutes` |
| userId | uid | Legacy: `userIds[0]`, written on every save so code that predates `userIds` still works. Entries from before 2026-11-24 have **only** this field; the repo reads them as `userIds: [userId]` |
| date | `'YYYY-MM-DD'` | Brussels day |
| durationMinutes | integer | 1 … 1440 |
| description | string | May be empty |
| postId?, taskId? | string | Optional links; entries work without either |
| category? | Category | Defaults from the linked post/task |
| createdBy | uid | Server-set, audit |
| createdAt, updatedAt | Timestamp | |

- All totals (homepage, time overview, post/task time spent) are computed from these docs.
- Totals are **person-hours**: a shared entry counts once per person (`perPerson` / `personMinutes` in `src/lib/time/aggregate.ts`). 1h30 for Ian + Luna = 1h30 each, 3h team total, the same as two separate entries.
- The `userId`+`date` index is no longer queried (no member filter on the server); kept so deploying indexes does not ask to delete it.

### `tags/{slug}` — public read

| Field | Type | Notes |
|---|---|---|
| name | string | Display name, e.g. "Pitch deck" |
| slug | string | Same as the doc ID, e.g. `pitch-deck` |
| color | string | Token name from the fixed tag palette |
| createdBy | uid | |
| createdAt | Timestamp | |

- Case-insensitive uniqueness comes for free: the doc ID is the slug of the name, and inline create uses `create()` (fails if it exists → reuse the existing tag).
- Notion `Milestone` and `Week` values become tags (decision 2026-11-03).

## Indexes

Single-field indexes are automatic. Composite indexes we expect (kept in `firestore.indexes.json`, added in step 3.3):

| Collection | Fields | Used by |
|---|---|---|
| posts | `status` ASC, `publishedAt` DESC | Public blog overview, homepage recent posts |
| posts | `status` ASC, `updatedAt` DESC | Drafts page |
| timeEntries | `userId` ASC, `date` DESC | Time overview filtered by member + date range |
| timeEntries | `postId` ASC, `date` DESC | Post detail page (time spent on the post) |

The emulator does not enforce composite indexes. Any new `where` + `orderBy` on a different field needs an entry here and in `firestore.indexes.json`.

Tasks and tags are small enough to load whole and sort in the client.
