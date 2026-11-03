# AGENTS.md — Bachelor's Thesis Progress Platform

> These are the instructions for any AI coding agent (Claude Code, Codex, Cursor, etc.) working on this repository.
> `CLAUDE.md` imports this file. The step-by-step build order is in **`PLAN.md`**. Read both before doing anything.

---

## 1. What we are building

This is a **collaborative Bachelor's Thesis Progress Platform**, not a generic blog. It is for a team of three Howest / DEVINE students.

It is the team's single place for:
- documenting the thesis journey: research, design, development, feedback and reflection, written as blog posts,
- planning: tasks with statuses, assignees, tags and deadlines,
- time tracking: hours per person per day, which is a mandatory part of the thesis,
- letting **anyone (including the coach) follow progress at any time without logging in**. Reading is public; only the team logs in, to add or edit.

It must replace their scattered Notion documentation. That documentation is migrated in Phase 6.

**Guiding principle:** documenting work should feel easy, not like another assignment. When you are unsure, choose the faster and clearer everyday workflow.

### Team

| Display name | Full name       | Thesis role  | Platform role |
|--------------|-----------------|--------------|---------------|
| Ian          | Ian Bakeland    | Development  | editor        |
| Luna         | Luna Ben Elfkih | UX           | editor        |
| Indi         | Indi Watté      | Design       | editor        |

There are **no viewer or coach accounts**. Visitors who are not logged in can read everything that is published. Only the three editors have accounts.

Note: the thesis *roles* (Development / UX / Design) use the same words as the content *categories* (UX / Design / Development), but they are **separate fields**. A person's role says nothing about a post's category: anyone can write in any category. Never derive one from the other.

---

## 2. Tech stack and architecture decisions

Use these unless the user approves a change. If you want to deviate, **explain the reasoning and ask first.**

| Concern | Choice | Why |
|---|---|---|
| Framework | **Astro** (latest stable), TypeScript `strict` | Requested. Follow https://docs.astro.build conventions (tutorial: https://docs.astro.build/en/tutorial/0-introduction/) |
| Rendering | **`output: 'server'`** (on-demand rendering) with a server adapter | Every data page is behind authentication and reads live Firestore data, so static pre-rendering is not enough. You may pre-render purely static pages (`export const prerender = true`) |
| Adapter / hosting | **`@astrojs/vercel`** (Vercel) | Simplest deploy for SSR Astro. Keep the adapter swappable (Node adapter for local/other hosts) |
| Interactive islands | **React** via `@astrojs/react` | TipTap, Kanban drag and drop and filters need client state. React has the best TipTap support. Use islands only where interactivity is needed and keep everything else as `.astro` |
| Server mutations | **Astro Actions** (`astro:actions`) with Zod validation | Server-side validation, typed calls and no page reloads |
| Auth | **Firebase Authentication** (email + password, no public sign-up) | Requested |
| Sessions | Firebase ID token → **httpOnly session cookie** (`firebase-admin` `createSessionCookie`), verified in **Astro middleware** → `Astro.locals.user` | SSR pages know the user, sessions persist, and route protection happens on the server |
| Roles | **Custom claim** `{ role: 'editor' }`, mirrored in `users/{uid}.role` | Security Rules and the server can check editor rights without an extra read. The role type stays extensible in case a role is ever needed later |
| Database | **Cloud Firestore**: Admin SDK on the server, Security Rules as defence in depth | Requested |
| Images | **Vercel Blob** (Hobby plan): browser upload with `@vercel/blob/client`, using a token from `/api/upload` that checks the editor session, `image/*` and ~10 MB | Free without a credit card (Firebase Storage requires Blaze). Browser upload avoids Vercel's 4.5 MB function body limit. See `docs/decisions.md` |
| Editor | **TipTap** (v3 if stable) | Requested. Notion-like and extensible |
| Content format | **TipTap JSON is the source of truth.** Also store derived `contentMarkdown` and `searchText` | Lossless round-trip in the editor, Markdown import/export, and full-text search without raw HTML |
| Styling | **Plain CSS only**: custom properties (design tokens) in `src/styles/*.css` + scoped `<style>` blocks in `.astro` components + plain `.css` files (or CSS Modules) for React islands. **No Tailwind, no CSS frameworks, no CSS-in-JS, no Sass** — this is a team decision, do not suggest them | A distinctive, non-template look. Fewer dependencies. Tokens are easy to maintain |
| Fonts | Self-hosted via `@fontsource/*` | No runtime third-party requests |
| Charts | Hand-built SVG/CSS components | Only bar charts and tables are needed, so no chart library is required |
| Code highlighting | `lowlight` (TipTap CodeBlockLowlight) in the editor, with the same highlighter at render time | Highlighting matches in the editor and in published posts |
| Drag and drop | `@dnd-kit/core` (Kanban) and the TipTap drag-handle extension (blocks) | Accessible, maintained |
| Env vars | `astro:env` schema (`envField`), with `access: 'secret'` for server values | Typed and validated. Secrets can never reach the client bundle |
| Tests | Vitest (unit), `@firebase/rules-unit-testing` + Firebase Emulator (rules), Playwright (e2e) | |
| Local dev | **Firebase Emulator Suite** (Auth, Firestore). Images use a separate free **dev** Vercel Blob store | Full development and testing without touching production data |

**Do not add** other services or heavy libraries (state managers, UI kits, CSS frameworks, ORMs, date libraries beyond what is needed) without a clear reason that you record in `docs/decisions.md`.

### Server and client boundary (important)

- `firebase-admin` and the service account are imported **only** in `src/lib/server/**`, in middleware and in actions. Never in components that ship to the browser.
- The client Firebase Web SDK is used only for: (1) sign-in to get an ID token and (2) optional realtime listeners if they are needed later. Image uploads use `@vercel/blob/client` against `/api/upload`.
- All Firestore **writes** go through Astro Actions. Each action checks `locals.user.role === 'editor'`, validates input with Zod, and sets server-controlled fields (`authorId`, `createdBy`, timestamps) itself. **Never trust client-sent identity fields.**
- Security Rules must still be correct and restrictive, as if the client wrote directly. This is defence in depth.

---

## 3. Project structure (target)

```
/
├─ AGENTS.md  CLAUDE.md  PLAN.md  README.md
├─ astro.config.mjs  tsconfig.json  package.json  .env.example
├─ firebase.json  .firebaserc  firestore.rules  firestore.indexes.json
├─ docs/
│  ├─ decisions.md          # architecture decision log (short entries)
│  ├─ data-model.md         # collections, fields, invariants
│  ├─ design-system.md      # tokens, components, usage rules
│  ├─ notion-migration.md   # mapping + migration report
│  └─ progress-log.md       # what was done per session, open issues
├─ scripts/                 # run with tsx; use the Admin SDK; never bundled
│  ├─ create-user.ts        # create an editor account, set claims
│  ├─ seed-team.ts          # seed Ian/Luna/Indi profile docs (idempotent)
│  └─ migrate-notion.ts     # transform Notion snapshot → Firestore (idempotent)
├─ migration/
│  ├─ notion-snapshot/      # raw JSON/Markdown fetched via Notion MCP (read-only copy)
│  └─ out/                  # dry-run output, reports
├─ public/team/             # ian.jpg, luna.jpg, indi.jpg (placeholders, replaceable)
├─ src/
│  ├─ actions/              # Astro Actions: posts, tasks, timeEntries, tags, users
│  ├─ components/
│  │  ├─ ui/                # Button, Input, Select, Tag, Badge, Avatar, Dialog, Toast, EmptyState …
│  │  ├─ layout/            # Header, Nav, AccountMenu, Footer
│  │  ├─ blog/  planning/  time/  home/
│  │  └─ editor/            # TipTap React island + extensions
│  ├─ config/               # team.ts, categories.ts, statuses.ts, site.ts
│  ├─ layouts/              # BaseLayout.astro, AppLayout.astro, PostLayout.astro
│  ├─ lib/
│  │  ├─ server/            # firebase-admin init, repositories (posts.ts, tasks.ts …), auth/session
│  │  ├─ client/            # firebase web init, upload helpers
│  │  ├─ content/           # tiptap extensions list (shared), json↔markdown, render-to-html, searchText
│  │  ├─ time/              # pure duration/aggregation functions (unit-tested)
│  │  └─ validation/        # Zod schemas shared by actions and forms
│  ├─ middleware.ts         # session cookie → locals.user; route guards
│  ├─ pages/                # routes (see §6)
│  └─ styles/               # tokens.css, base.css, typography.css, prose.css
└─ tests/  (unit/ rules/ e2e/)
```

Layering rule: **pages/components → actions/repositories → Firestore.** Components never talk to Firestore directly. Business logic (aggregation, slugging, Markdown conversion) lives in pure functions in `src/lib/**` and has unit tests.

---

## 4. Data model (Firestore)

Use stable document IDs and reference users by **uid**, never by display name. All timestamps are Firestore `Timestamp`. Calendar dates where the time of day does not matter (time entry dates, due dates) are stored as **`'YYYY-MM-DD'` strings in the Europe/Brussels timezone**. This avoids timezone off-by-one bugs.

```ts
type Role = 'editor';
type Category = 'ux' | 'design' | 'development';          // fixed, always available
type PostStatus = 'draft' | 'published';
type TaskStatus = 'not_started' | 'in_progress' | 'done'; // exactly these three

users/{uid}
  displayName: string        // "Ian"
  fullName: string           // "Ian Bakeland"
  thesisRole: string         // "Development" | "UX" | "Design" (label only, not a Category)
  // email is NOT stored here: users docs are publicly readable. Email lives only in Firebase Auth.
  role: Role
  photoUrl?: string
  initials: string
  color: string              // personal accent for avatars/charts
  active: boolean
  order: number
  createdAt, updatedAt

posts/{postId}
  title, slug (unique), excerpt
  content: object            // TipTap JSON (source of truth)
  contentMarkdown: string    // derived on save
  searchText: string         // derived, lowercased plain text (title + excerpt + body)
  coverImage?: { url, path, alt }
  category: Category         // exactly one primary category
  tagIds: string[]
  authorId: uid              // set server-side from the session; immutable
  contributorIds: uid[]
  status: PostStatus
  publishedAt?: Timestamp    // user-editable publication date
  aiUsed: boolean            // AI disclosure (default false); shown on the post
  aiNotes?: string           // how AI was used
  source?: { type: 'notion', url, notionId, importedAt }
  notionExtra?: map          // migrated Notion properties without a target field
  createdAt, updatedAt, updatedBy

tasks/{taskId}
  title, description (plain text or short Markdown)
  status: TaskStatus
  assigneeIds: uid[]
  category?: Category
  tagIds: string[]
  dueDate?: 'YYYY-MM-DD'
  startDate?: 'YYYY-MM-DD'
  relatedPostId?: string
  estimatedMinutes?: number
  order: number              // ordering within a Kanban column
  source?: { type: 'notion', url, notionId, importedAt }
  notionExtra?: map
  createdBy, createdAt, updatedAt

timeEntries/{entryId}
  userId: uid                // whose time it is (defaults to the logged-in user)
  date: 'YYYY-MM-DD'
  durationMinutes: number    // integer > 0, max 24*60
  description: string
  postId?: string
  taskId?: string
  category?: Category        // defaults from linked post/task; needed for "hours per category"
  createdBy: uid             // who registered it (audit)
  createdAt, updatedAt

tags/{slug}                  // doc ID = slug of the name → uniqueness is enforced by the ID
  name, slug
  color: string              // from a fixed tag palette in tokens
  createdBy, createdAt
```

Derived values (never stored as truth):
- A task's **actual time spent** = the sum of `timeEntries` where `taskId == task.id`.
- A post's **time spent** = the sum of `timeEntries` where `postId == post.id`.
- All homepage and time-overview totals are computed from `timeEntries`, `posts` and `tasks`. **Never hardcode numbers.**

Categories are a **fixed config** (`src/config/categories.ts`) with label and colour, kept separate from free `tags`. In the UI, the primary category and the additional tags must always look different.

Document every collection, its invariants and its composite indexes in `docs/data-model.md`. Keep `firestore.indexes.json` in sync.

---

## 5. Authentication, roles and security

- **No public registration.** Accounts are created with `scripts/create-user.ts` (Admin SDK). It prompts for or generates a password, sets custom claims `{ role }`, and creates the `users/{uid}` doc. Adding a future user = run the script once. No code change.
- **Passwords are never in the repo**, in env files, in seed scripts or in logs. Each person has their own password.
- **Login:** `/login` signs in with the Web SDK, POSTs the ID token to `/api/auth/session`, and the server sets an httpOnly, Secure, SameSite=Lax session cookie (about 14 days). Logout clears the cookie and revokes refresh tokens.
- **Middleware** verifies the cookie on every request (`checkRevoked: true`) and populates `locals.user = { uid, role, displayName, ... } | null`.
- **Access model: public read, editor write.**
  - **Public (no login):** the homepage (including recent posts and progress stats), the blog overview and published posts, planning (all views, read-only), time tracking (read-only) and Markdown export of published posts. The coach simply uses the public URL.
  - **Editor only (logged in):** `/blog/new`, `/blog/[id]/edit`, `/blog/drafts`, `/profile`, every Action that mutates data, and all edit UI (buttons, quick-add, drag and drop, inline edits).
  - Visitors who are not logged in **never see edit controls.** The board is read-only for them, with no drag and drop. A "Team login" link sits in the header/footer.
  - Unauthenticated access to an editor page → redirect to `/login?next=…`.
- **Drafts** are visible to editors only. They must never appear on public pages, in counts, in search or in exports.
- **No impersonation:** `authorId` is always taken from the session on create and cannot be changed by the client. Contributors are free to pick from active users.
- **Firestore Rules** (`firestore.rules`): default deny. **Public read** of `posts` where `status == 'published'`, and of `tasks`, `timeEntries`, `tags` and `users`. Draft posts can be read by editors only. Any collection not listed stays deny-all. Writes are editor only, with field validation (types, enums, `authorId == request.auth.uid` on create, immutable `authorId`/`createdAt`). `users` docs can be written only by the Admin SDK, except that an editor may update their own `photoUrl`. **Never `allow read, write: if true`.**
- **Image uploads (`/api/upload`, Vercel Blob):** blobs are public-read (images in published posts and avatars must load for visitors). The token endpoint refuses anyone who is not a logged-in editor, allows only `image/*`, a maximum of about 10 MB, and only paths under `posts/`, `covers/` and `avatars/{uid}/` (own uid only). Tested like the rules.
- Rules are tested with the emulator in `tests/rules/` (editor, anonymous, wrong-author cases; anonymous can read published data but cannot read drafts or write anything).

Because everything published is public, never put private information in posts, tasks or time descriptions, and never expose emails or other personal data in public docs. Add a `SITE_NOINDEX` setting (default `true`) that emits `<meta name="robots" content="noindex">`, so the site is public but not indexed by search engines unless the team wants that.

---

## 6. Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Hero, team, recent posts, progress overview, footer |
| `/login` | public | Login |
| `/blog` | public | Overview with list/gallery toggle, filters, search |
| `/blog/[slug]` | public (drafts: editor only) | Post detail with author, contributors, category, tags, time spent, linked tasks |
| `/blog/new` | editor | Create post |
| `/blog/[id]/edit` | editor | Edit post. (Astro-friendly alternative to `/blog/edit/[id]`. Either is fine; pick one and be consistent.) |
| `/blog/drafts` | editor | The user's drafts, plus all team drafts |
| `/planning` | public (editing: editor) | Kanban (default), list and calendar/timeline views via `?view=` |
| `/time-tracking` | public (editing: editor) | Overview and charts. Quick-add for editors |
| `/profile` | editor | Own profile, photo, password reset link |
| `/api/auth/session` | — | POST to create the session, DELETE to log out |
| `/api/upload` | editor | Issues Vercel Blob client-upload tokens (image only, ~10 MB) |
| `/api/export/[id].md` | public (published only) | Markdown export of a post |

View state (filters, view mode, search) lives in **URL query params**, so links can be shared and the back button works.

---

## 7. Feature requirements (summary; acceptance criteria are in PLAN.md)

**Homepage:** a real project hero (title, description, team/project identity, a restrained graphic, a link to the blog). A team section with 3 profiles (photo or placeholder, name, role). 3 to 6 recent published posts (cover, title, excerpt, author, date, category, tags; each clickable). A progress overview with total hours, published posts, completed tasks and in-progress tasks, all live from the DB. A footer with the project title, team, Howest / DEVINE and nav links.

**Blog overview:** a list view (dense: title, author, date, category, time spent) and a gallery view (cover cards), switchable. Filters: category (the 3 primary categories, always shown), tags (multi-select), author, date range and full-text search over title and content. Filters combine. Active filters show as removable chips with "clear all". A result count is always visible. It must stay fast with hundreds of posts: load lightweight metadata on the server and filter in the client island. Never load full `content` in the overview.

**Editor (Notion-like):** H1–H3, paragraph, bold, italic, underline, strike, bullet/numbered/check lists, quote, code block with syntax highlighting, inline code, links, images with captions, tables, divider, undo/redo. Also: drag-and-drop/paste image upload, image resize, a `/` slash-command menu, block drag handles, and a floating bubble menu for inline marks. Markdown import (paste or upload `.md`) and export. Autosave a local draft plus an explicit Save. An unsaved-changes indicator and a `beforeunload` guard.

**Post form:** title, excerpt, cover image, category (required, exactly one), tags (multi-select with **create-new inline**, without leaving the page), author (auto, read-only), contributors, publication date, status (Draft/Published). Side panels: **Time** (add/list entries linked to this post) and **Tasks** (link existing tasks, or create new ones with assignees and status).

**Time tracking:** a quick-add form (member defaults to self, date defaults to today, hours + minutes, description, optional post/task) reachable from the header in **one click** on every page. Entries work without any post. The overview shows totals per member, a team total, per day (activity table), per week (bar chart), per month, per category, and a member comparison. Filter by member and date range. Editors can edit and delete entries, with a confirmation dialog.

**Planning:** a Kanban with exactly 3 columns (Not started / In progress / Done) and drag-and-drop between and within columns, with optimistic UI and rollback on error. A list view (task, status, assignees, tags, due date; sortable). A calendar/timeline view by due date (lower priority). Filters for category, tag, assignee and status. Fast creation (inline "+ Add task" per column, and a full dialog). Edit, delete with confirmation, multiple assignees, tags, dates, related post, estimate, and actual time (derived).

**General UX:** confirmation dialogs for destructive actions. Toasts for save/publish/update/error. Useful empty states with a call to action. Inline form validation with clear messages. No full page reloads for interactive operations. Keyboard accessible. WCAG AA contrast.

---

## 8. Design direction

**Concept: "thesis lab notebook".** It should feel editorial, calm and precise, like a well-typeset research journal with a quiet grid. It must **not** look like a generic SaaS or admin dashboard.

- **Desktop-first, tuned for 1440px.** Content max-width about 1200px. Reading column for posts about 68ch. Must remain usable on tablet and phone (reading posts, checking tasks, adding time).
- **Typography carries the design.** A characterful serif for display headings (for example *Newsreader*, *Fraunces* or *Instrument Serif*), a highly readable sans for UI and body (for example *IBM Plex Sans*, *Geist* or *Source Sans 3*), and a mono for metadata such as dates, durations and tags (for example *IBM Plex Mono* or *JetBrains Mono*). Use a modular type scale defined in tokens. Long-form `prose.css` must be excellent: line-height about 1.65, good heading rhythm, styled tables, code, quotes and captions.
- **Colour:** warm off-white "paper" background, near-black "ink" text, and hairline borders. **One accent colour per primary category**, used consistently everywhere (chips, chart bars, Kanban labels). For example UX = deep teal, Design = vermilion/coral, Development = indigo. Status colours: Not started = neutral grey, In progress = amber, Done = green. Each person also gets a personal colour for avatars and charts. All colours are tokens in `src/styles/tokens.css`. Check AA contrast.
- **Shape and detail:** small radii (2 to 6px). Use 1px borders and separators rather than shadows and floating cards. A subtle grid/ruled-line motif or a timeline graphic in the hero is the "interesting but restrained" detail. Use whitespace generously.
- **Avoid:** gradients, glassmorphism, oversized rounded cards everywhere, emoji-heavy UI, gratuitous animation (only short 120–200ms transitions for state changes; respect `prefers-reduced-motion`), and cluttered or multi-level navigation.
- **Navigation:** one top bar with Home · Blog · Planning · Time Tracking. On the right for editors: "+ New post", "+ Log time" and an account menu (avatar/initials → Profile, Drafts, Log out). Visitors who are not logged in get only a discreet "Team login" link. Highlight the active route.
- **Light and dark theme.** Dark follows the system setting by default, with a toggle in the header that saves the visitor's choice. Dark only overrides semantic tokens (see `docs/design-system.md`).
- Write the system down in `docs/design-system.md` and build a hidden `/dev/ui` page (editor only) that shows every UI component, for visual QA.

---

## 9. Notion migration rules

Source: https://app.notion.com/p/ianbakeland/Bachelorproef-Blog-Architect-work-1632636035db83de899e814e03519dd3

- Use the **Notion MCP tools** (`notion-search`, `notion-fetch`, `notion-query-data-sources`, `notion-get-users`, `notion-get-file-download-urls`, …). **Read only.** Never call create, update, move or delete tools on the Notion workspace. The Notion workspace must stay unchanged.
- Explore recursively: child pages, linked and inline databases, and nested blocks. Do not assume the link contains everything.
- **Workflow (mandatory order):** (1) inspect, (2) save a raw snapshot to `migration/notion-snapshot/`, (3) write the migration overview and the proposed property → field mapping in `docs/notion-migration.md`, listing missing and ambiguous data, (4) **stop and ask the user to approve the mapping**, (5) run `scripts/migrate-notion.ts --dry-run`, (6) run it for real, (7) validate and write the report.
- **Idempotent:** the document ID is derived from the Notion page ID (`notion-<id>`). Re-running updates and never duplicates.
- Preserve the content (Notion Markdown → TipTap JSON), formatting, images (downloaded and re-uploaded to Vercel Blob, not hot-linked, because Notion file URLs expire), authors (Notion user → uid via an explicit mapping table), assignments, dates, statuses and tags. Store `source.url`.
- **Never invent data.** If an author or date is unknown, leave it empty or flag it in the report, and do not guess. Every Notion property that has no target field must be listed in the report, not silently dropped. Where useful, preserve it in a `notionExtra` map on the document.

---

## 10. Working rules for the agent

1. **Follow `PLAN.md` in order.** Work one step at a time. When a step's acceptance criteria are met, tick it (`- [x]`) and add a one-line note in `docs/progress-log.md`.
2. **Checkpoints (🛑 in PLAN.md) need the user.** Stop and ask; do not guess. Examples are Firebase project credentials, the Notion mapping approval and the design direction sign-off.
3. **Explain major architectural decisions briefly before making them.** Record each in `docs/decisions.md` (date, decision, reason, alternatives).
4. **Read the official docs** before using an API (Astro, Firebase, TipTap). APIs change between major versions. Verify them instead of relying on memory, especially TipTap v3 extension names and Astro Actions/env APIs.
5. **TypeScript strict and no `any`** unless it is justified in a comment. Shared Zod schemas live in `src/lib/validation`.
6. **Keep components small and reusable.** UI lives in `components/ui`. There are no inline magic colours or spacing; use tokens.
6b. **Styling is plain CSS only.** Never install or use Tailwind (also not via `npx astro add tailwind`), utility-class frameworks, CSS-in-JS or Sass. Use modern native CSS instead: custom properties, nesting, `:has()`, container queries, `clamp()` for fluid type, and logical properties.
7. **Never commit secrets.** `.env` is gitignored. `.env.example` lists every variable with a placeholder. Service account JSON is never committed and is only read from a server env var.
8. **No mock data presented as real.** Seed and demo data, if needed, must be clearly marked (`demo: true`) and removable with one script. Production is populated only by real input and the Notion migration.
9. **Test as you go:** unit tests for pure logic, rules tests for every rule change, and Playwright e2e for the critical flows. Run `npm run check` (astro check + tsc), `npm run lint` and `npm test` before every commit.
10. **Commit small and often** with descriptive messages (`feat(blog): …`, `fix(time): …`). One step of the plan = one or a few commits.
11. **Verify in a browser.** For UI work, run the dev server with the emulators and check the page (Playwright screenshots at 1440px and 390px) before you call a step done.
12. **Report honestly.** If something does not work or was skipped, say so in the progress log and in your reply.

### Commands (keep up to date)

Node ≥ 22.23.4 (see `.nvmrc`; `nvm use`). In a non-interactive shell Astro 7 runs the dev server in the background: use `npx astro dev status|logs|stop`.

```bash
npm run dev          # astro dev (expects emulators when USE_FIREBASE_EMULATORS=true)
npm run emulators    # firebase emulators:start --import=.emulator-data --export-on-exit
npm run smoke        # starts the Firestore emulator, writes + reads one doc via the Admin SDK
npm run check        # astro check && tsc --noEmit
npm run lint         # eslint + prettier --check
npm run format       # prettier --write
npm test             # vitest (unit)
npm run test:rules   # rules tests against emulator
npm run test:e2e     # playwright
npm run build        # production build
npx tsx scripts/create-user.ts --email … --name Ian --role editor
```
