# PLAN.md — Build plan for the Bachelor's Thesis Progress Platform

> Execute top to bottom. Each step has **Do** and **Done when** (acceptance criteria).
> Tick `- [x]` when a step is done and log it in `docs/progress-log.md`. Commit and push after each step.
> 🛑 = **checkpoint**: stop and get the user's input before continuing.
> All rules, the stack, the data model and the design direction are in `AGENTS.md`. This file is only the order of work.

---

## Phase 0 — Kick-off

- [x] **0.1 Repository bootstrap**
  - Do: `git init` (if needed). Add `.gitignore` (node_modules, dist, .env*, !.env.example, .emulator-data, service-account*.json, migration/out). Create the `docs/` files listed in AGENTS.md §3 with headings only.
  - Done when: the repo has AGENTS.md, CLAUDE.md, PLAN.md, README.md stub, and the docs skeleton committed.

- [x] **0.2 🛑 Confirm prerequisites with the user**
  Ask (one round, with recommended defaults):
  1. Is there a Firebase project already? If not, the user creates one (Blaze plan only if needed; Spark is fine for Auth, Firestore and Storage at this scale) and provides the **web config** values. The service account goes into env vars on the deployment host, **never in chat**.
  2. Hosting: Vercel (recommended) or Firebase Hosting + Cloud Functions?
  3. Email addresses for Ian, Luna and Indi. Firebase login needs an email, and it is used only by the `create-user` script. There are no coach or viewer accounts, because reading is public (AGENTS.md §5).
  4. Project/team name for the hero, and whether there is a logo or brand colour.
  - Done when: answers are recorded in `docs/decisions.md`. Until credentials exist, all development uses the **Firebase Emulator Suite**.

---

## Phase 1 — Research and setup

- [x] **1.1 Study Astro**
  - Do: read the official tutorial (https://docs.astro.build/en/tutorial/0-introduction/) plus the docs on on-demand rendering, adapters, middleware, Actions, `astro:env`, and React islands (`client:*` directives).
  - Done when: `docs/decisions.md` has a short "Astro conventions we follow" note (rendering mode, islands policy, Actions for mutations, env schema).

- [ ] **1.2 Inspect the Notion workspace (read-only, no import yet)**
  - Do: with the Notion MCP tools, fetch the root page, walk all child pages and databases, and list the data sources with their property schemas and row counts. Identify the blog posts database/pages, the planning/tasks database, the people and any other relevant content. Fetch the Notion users list.
  - Done when: `docs/notion-migration.md` contains an **inventory** (what exists, where, how many items, property schemas, sample row) and a list of open questions. Nothing is written to Firestore or Notion.

- [ ] **1.3 Finalise architecture and schema**
  - Do: compare the AGENTS.md §4 data model with what Notion contains. Adjust fields if needed (for example extra Notion properties worth keeping). Write `docs/data-model.md` (collections, fields, invariants, indexes).
  - Done when: the data model is documented. Any deviation from AGENTS.md is recorded in `docs/decisions.md`, and AGENTS.md §4 is updated to match.

- [ ] **1.4 Scaffold Astro**
  - Do: `npm create astro@latest` (minimal, TypeScript strict). Add `@astrojs/react` and `@astrojs/vercel` (or the adapter chosen in 0.2) and set `output: 'server'`. Add ESLint, Prettier, Vitest and Playwright config, plus `tsx` for scripts. Styling is **plain CSS only**: do **not** add Tailwind or any CSS framework (decline it if the scaffolder offers it). Add the npm scripts from AGENTS.md §10.
  - Done when: `npm run dev` serves a placeholder page, and `npm run check`, `npm run lint`, `npm test` and `npm run build` all pass.

- [ ] **1.5 Firebase project config and emulators**
  - Do: add `firebase.json` (auth and firestore emulators + rules file), `.firebaserc`, and a placeholder `firestore.rules` (deny all for now). Define env in `astro.config.mjs` with `envField`: `PUBLIC_FIREBASE_API_KEY`, `PUBLIC_FIREBASE_AUTH_DOMAIN`, `PUBLIC_FIREBASE_PROJECT_ID`, `PUBLIC_FIREBASE_APP_ID`, `USE_FIREBASE_EMULATORS` (public, boolean), `FIREBASE_SERVICE_ACCOUNT_BASE64` (server, secret, optional when using emulators), `SESSION_COOKIE_NAME`, `BLOB_READ_WRITE_TOKEN` (server, secret; from a free dev Vercel Blob store locally). Write `.env.example`. Create `src/lib/server/firebase-admin.ts` and `src/lib/client/firebase.ts`, both emulator-aware.
  - Done when: `npm run emulators` starts Auth and Firestore. A smoke script writes and reads a doc through the Admin SDK against the emulator. No secret appears in the client bundle (grep `dist/` for `private_key`).

---

## Phase 2 — Design foundation

- [ ] **2.1 Visual identity proposal**
  - Do: following AGENTS.md §8, choose the fonts, type scale, colour palette (paper/ink, 3 category colours, 3 status colours, 3 personal colours, tag palette), spacing scale, radii and border styles. Write `src/styles/tokens.css`, `base.css` and `typography.css`. Build a static `/dev/ui` style-guide page that shows the type scale, colours, and a sample hero and post layout.
  - Done when: the style guide renders. Screenshots at 1440px and 390px are saved to `docs/screenshots/`. Contrast is checked (AA).

- [ ] **2.2 🛑 Design sign-off**
  - Do: show the user the style-guide screenshots and ask for approval or adjustments (fonts, accents, overall feel).
  - Done when: the user approves. Changes are applied and the decision is logged.

- [ ] **2.3 Core UI components**
  - Do: build `components/ui`: Button (primary/secondary/ghost/danger, sizes, loading), IconButton, Input, Textarea, Select, Checkbox, DateInput, DurationInput (h + m), MultiSelect/Combobox with **create-new option**, CategoryBadge, TagChip (removable), StatusBadge, Avatar (photo or initials + personal colour), AvatarStack, Dialog, ConfirmDialog, Toast system, EmptyState, Tabs/SegmentedControl (view switchers), Skeleton, Tooltip. Use React for interactive pieces and `.astro` for static ones. Put all of them on `/dev/ui`.
  - Done when: every component is on `/dev/ui`, works with the keyboard, has visible focus states, and uses only tokens.

- [ ] **2.4 Layouts and navigation**
  - Do: `BaseLayout` (head, fonts, meta), `AppLayout` (header + main + footer), Header with nav (Home · Blog · Planning · Time Tracking, active state), editor actions ("+ New post", "+ Log time"), AccountMenu, responsive collapse (menu button < 900px), and Footer (project title, team, Howest / DEVINE, links). Add 403 and 404 pages.
  - Done when: the layouts render at 1440, 1024, 768 and 390px with no horizontal scroll.

---

## Phase 3 — Authentication and backend

- [ ] **3.1 Session auth**
  - Do: the `/login` page (email + password, errors in plain language, "forgot password" via Firebase reset email). `POST /api/auth/session` (verify the ID token, create the session cookie). `DELETE` to log out (clear the cookie, revoke tokens). `src/middleware.ts` verifies the cookie, sets `locals.user`, and applies route guards (AGENTS.md §5/§6). Type `App.Locals`.
  - Done when: e2e tests show that login → redirect to `next`, refresh keeps the session, logout works, an editor page while logged out redirects to login, and public pages (`/`, `/blog`, `/planning`, `/time-tracking`) load without login and show no edit controls.

- [ ] **3.2 User management scripts**
  - Do: `scripts/create-user.ts` (args: email, display name, full name, thesis role, role editor; prompts for a password or generates one and prints it **once** to the terminal; sets custom claims; upserts `users/{uid}`). `scripts/seed-team.ts` reads `src/config/team.ts` (Ian/Luna/Indi metadata, photo paths, colours) and upserts profile docs idempotently (no passwords). Document both in README ("Adding a new team member").
  - Done when: against the emulator, the 3 editor accounts are created, and re-running causes no duplicates.

- [ ] **3.3 Firestore rules, upload endpoint + tests**
  - Do: write the real rules (AGENTS.md §5) and composite indexes. Write `tests/rules/*.test.ts` covering anonymous / editor / other-editor, for every collection and operation, including draft visibility, `authorId` immutability, enum and type validation, Add `/api/upload` (Vercel Blob `handleUpload`) and tests that it rejects anonymous users, non-images, files over ~10 MB and paths outside the allowed prefixes.
  - Done when: `npm run test:rules` is green. There is no `if true` anywhere.

- [ ] **3.4 Repositories and Actions skeleton**
  - Do: `src/lib/server/repos/{users,posts,tasks,timeEntries,tags}.ts` (typed converters, CRUD, queries). `src/lib/validation/*.ts` Zod schemas. `src/actions/index.ts` with a shared `requireEditor(context)` guard. Tags actions (list, create with case-insensitive uniqueness) as the first vertical slice.
  - Done when: a unit or integration test against the emulator creates a tag through the action as an editor, and the same call is rejected when anonymous.

- [ ] **3.5 Profile page**
  - Do: `/profile` shows the name, role, email and avatar. Editors can upload a profile photo (Vercel Blob `avatars/{uid}/`) and request a password reset.
  - Done when: an uploaded photo appears in the header avatar and on the homepage team section.

---

## Phase 4 — Core functionality (homepage and blog)

- [ ] **4.1 Content pipeline (shared, before the editor UI)**
  - Do: `src/lib/content/extensions.ts` is the single list of TipTap extensions, used by both the editor and the renderer. Add `toHtml(json)` (server-side, TipTap's server HTML generator), `toMarkdown(json)` / `fromMarkdown(md)` (official TipTap Markdown support if available in the installed version, otherwise a documented converter), `toSearchText(json)`, and `slugify` + a unique-slug helper. Include custom nodes: `figure` (image + caption + width), `codeBlock` (with language).
  - Done when: unit tests round-trip a fixture that contains **every** supported block (JSON → MD → JSON keeps the structure, and rendered HTML matches a snapshot). Code blocks are highlighted in the HTML output.

- [ ] **4.2 Rich text editor island**
  - Do: a React `Editor` component that includes: StarterKit (headings 1–3, lists, quote, code, HR, undo/redo, strike, underline, link), TaskList/TaskItem, Table (+ row/col controls), CodeBlockLowlight + language picker, Image/figure with caption, **resize** handles, **drag-drop and paste upload** to Vercel Blob (progress + error), Placeholder ("Type '/' for commands"), a **slash-command menu** (`@tiptap/suggestion`, keyboard navigable, filterable), a **bubble menu** for inline marks and links, and a **block drag handle**. Add Markdown import (paste `.md` or upload a file) and export. Style it with `prose.css`, so the editor looks like the published post.
  - Done when: every item in the AGENTS.md §7 editor list works manually. An e2e test types a heading, a list, a checklist, code, a table and an image, saves, reloads, and the content is identical.

- [ ] **4.3 Post create and edit**
  - Do: `/blog/new` and `/blog/[id]/edit`. Metadata panel: title, excerpt, cover upload, category (required, segmented UX/Design/Development), tags (combobox with inline create), author (read-only, from the session), contributors (AvatarStack picker), publication date, Draft/Published toggle. Actions `createPost` and `updatePost` set `authorId` and timestamps on the server, derive `contentMarkdown`/`searchText`, and ensure slug uniqueness. Add a **dirty indicator** ("Unsaved changes" / "Saved · 12:04"), the Ctrl/Cmd+S shortcut, a `beforeunload` guard, a localStorage draft backup (recover prompt), a delete with confirmation, and toasts.
  - Done when: e2e tests show that create draft → leave → reopen → content intact → publish → visible in the blog, editing an existing post persists changes, and an anonymous visitor cannot reach these pages or call the actions.

- [ ] **4.4 Post detail page**
  - Do: `/blog/[slug]` renders the SSR HTML from JSON with a header (category badge, title, excerpt, cover, author + contributors avatars, publication date, last updated, total time spent on the post, tags). An optional table of contents for long posts. Below the content: time entries for this post and linked tasks with status. Editors see Edit, Export .md and Delete buttons. A draft gets a "Draft" banner and editor-only access.
  - Done when: rendering is pixel-checked at 1440px and 390px with the full-feature fixture post, and the Markdown export downloads correctly.

- [ ] **4.5 Blog overview with filters**
  - Do: `/blog`. The server loads published posts' **metadata only** (no `content`), plus per-post time totals. A React island provides a list/gallery toggle; filters for category (3 always visible), tags (multi, AND/OR toggle optional), author/contributor, and date range (from–to, plus quick presets); and search (debounced, over title + excerpt + `searchText`). Show a result count, removable filter chips with "Clear all", sort (newest, oldest, title), state synced to URL params, and empty states ("No posts match" with a clear-filters button; "No posts yet" with a CTA for editors). Add `/blog/drafts` for editors.
  - Done when: unit tests cover the filter logic (combinations). e2e: apply category + tag + author + search → the correct count, removing a chip updates the results, and the URL can be shared.

- [ ] **4.6 Homepage**
  - Do: hero (title, description, team identity, restrained grid/timeline graphic, "Explore the blog" link); team section from the `users` collection (photo or placeholder from `public/team/`, name, thesis role); recent posts (3–6 published); progress overview (total hours, published posts, tasks done, tasks in progress), all computed live and visible to everyone (drafts excluded).
  - Done when: the numbers match the database (an integration test seeds the emulator and asserts the rendered numbers), and the page looks finished at 1440px.

---

## Phase 5 — Planning and time tracking

- [ ] **5.1 Time logic library**
  - Do: pure functions in `src/lib/time/`: `formatDuration(min)` → "2h 30m", `parseDuration("2:30" | "2h30" | "150m")`, the Europe/Brussels `today()`, ISO week helpers, `groupByDay/Week/Month`, `totalsByUser`, `totalsByCategory` (entry.category → linked post/task category → "Uncategorised").
  - Done when: Vitest coverage is ≥ 95% for this folder, including edge cases (week 53, DST change, month boundaries, zero entries).

- [ ] **5.2 Time entry CRUD + quick-add**
  - Do: actions `createTimeEntry`, `updateTimeEntry` and `deleteTimeEntry` (editor only; `createdBy` comes from the session; minutes must be an integer from 1 to 1440; date must not be in the future without a confirmation). A **QuickLogTime dialog** opens from the header "+ Log time" and with a keyboard shortcut (for example `T`). Fields: member (default = self), date (default = today), hours + minutes, description, optional post and task (searchable selects; picking one pre-fills the category). The dialog is also embedded in the post editor's Time panel (pre-linked to the post) and in the task dialog.
  - Done when: logging time takes ≤ 4 interactions from any page. e2e: add, edit and delete an entry, and the totals update without a page reload.

- [ ] **5.3 Time tracking overview**
  - Do: `/time-tracking`. Filters: date range (this week / this month / all / custom) and member. Blocks: team total + per-member totals (with personal colours); a **weekly bar chart** stacked per member (SVG); hours per month; hours per category (UX/Design/Development); a **daily activity table** (rows = days, columns = members, cells = hours, totals row/column); and the entries list (sortable, linked post/task, edit/delete for editors). Add a CSV export of the filtered entries (useful for the thesis appendix).
  - Done when: an integration test seeds known entries and asserts every displayed total. Charts have accessible text alternatives.

- [ ] **5.4 Task CRUD**
  - Do: actions `createTask`, `updateTask`, `moveTask` (status + order) and `deleteTask`. A TaskDialog with title, description, status, assignees (multi), category, tags (inline create), start/due date, related post, estimate (DurationInput), actual time (derived, read-only, with a "Log time" button).
  - Done when: e2e tests create, edit and delete with confirmation, and an anonymous visitor sees tasks read-only (no drag and drop, no edit buttons).

- [ ] **5.5 Planning views**
  - Do: `/planning?view=board|list|calendar`. **Board:** 3 columns with counts, task cards (title, category colour, tags, assignee avatars, due date with overdue styling, time logged / estimate), `@dnd-kit` drag between and within columns with optimistic update + rollback + toast on failure, keyboard drag support, and inline "+ Add task" per column. **List:** a sortable table (task, status, assignees, tags, due date) with an inline status change. **Calendar/timeline:** a month grid by due date plus an "upcoming 14 days" list (keep it simple). Shared filters: category, tag, assignee (including "My tasks"), status, and search, all synced to the URL.
  - Done when: e2e drags a task from Not started → In progress → Done and the status persists after reload. Filters work in all views.

- [ ] **5.6 Connect posts ↔ tasks ↔ time**
  - Do: the post editor's Tasks panel (link existing tasks, create new ones linked to the post), a related-post link on task cards, and time entries linked to both. The post detail shows linked tasks and time, and the task dialog shows linked time entries. Deleting a post or task asks whether to unlink or keep the linked entries; **never delete time entries silently**.
  - Done when: the cross-links work in both directions and the integrity behaviour is tested.

---

## Phase 6 — Notion migration

- [ ] **6.1 Snapshot**
  - Do: using the read-only Notion MCP tools, save the raw data of every relevant page and database row (properties + content as Notion Markdown + file references) to `migration/notion-snapshot/` as JSON. Commit the snapshot only if it contains no sensitive data; otherwise gitignore it and tell the user.
  - Done when: the snapshot item count matches the inventory from 1.2.

- [ ] **6.2 Mapping proposal → 🛑 approval**
  - Do: complete `docs/notion-migration.md` with a summary (counts per type), a **property → field mapping table** (for posts and tasks), status mapping (Notion statuses → `not_started|in_progress|done`), tag mapping (Notion tags → category vs additional tags), a people mapping (Notion user/name → uid), image handling, and a list of **ambiguous or missing data** with a proposed treatment for each.
  - Done when: the user explicitly approves the mapping (or changes it).

- [ ] **6.3 Migration script (dry run)**
  - Do: `scripts/migrate-notion.ts` reads the snapshot, converts Notion Markdown → TipTap JSON (via the content pipeline from 4.1), downloads images (`notion-get-file-download-urls`) and uploads them to Vercel Blob, creates missing tags, and builds the docs with IDs `notion-<pageId>` and `source.{url,notionId,importedAt}`. Unmapped properties go to `notionExtra`. `--dry-run` writes the planned docs + a diff report to `migration/out/` without touching Firestore.
  - Done when: the dry-run report shows the number of posts, tasks, tags and images, and lists every warning.

- [ ] **6.4 Run migration**
  - Do: run against the emulator first and verify it in the UI. Then 🛑 confirm with the user before running against **production**. Run it, then re-run it to prove idempotency (0 creates on the second run).
  - Done when: the counts match the snapshot, there are no duplicates, and spot checks (at least 5 posts and 5 tasks) are compared side by side with Notion for formatting, author, dates, tags and assignees.

- [ ] **6.5 Migration report**
  - Do: add a final report in `docs/notion-migration.md` covering what was migrated, what was not and why, warnings, and manual follow-ups for the team.
  - Done when: the report has been shared with the user.

---

## Phase 7 — Testing, polish and deploy

- [ ] **7.1 Full workflow e2e suite**
  - Do: Playwright specs for login per account (Ian, Luna, Indi), create/edit/publish a post with every formatting feature, inline tag creation, image upload (cover + inline), the filter/search matrix, quick time log, the board drag and drop, anonymous read-only checks (all public pages load, no edit UI, actions rejected), and drafts hidden from anonymous visitors everywhere (lists, counts, search, export).
  - Done when: everything is green locally against the emulators.

- [ ] **7.2 Security review**
  - Do: rerun the rules tests. Grep the build output for secrets. Confirm that every Action checks the role and that no client code imports `firebase-admin`. Check the cookie flags. Attempt direct Firestore writes from the browser console while logged out (they must fail), and try reading a draft while logged out (it must fail).
  - Done when: the findings are fixed and listed in `docs/decisions.md`.

- [ ] **7.3 UX polish pass**
  - Do: review every page at 1440, 1024, 768 and 390px. Check empty states, loading skeletons, error messages, focus order, `prefers-reduced-motion`, typography rhythm in long posts, and the Lighthouse accessibility score (≥ 95).
  - Done when: screenshots of each page are in `docs/screenshots/`, and the issues found are fixed.

- [ ] **7.4 Deploy**
  - Do: configure the hosting env vars (the user pastes the service account into the host's secret settings, never into chat or the repo), connect a production Vercel Blob store to the project (sets `BLOB_READ_WRITE_TOKEN`), deploy the Firestore rules and indexes (`firebase deploy --only firestore`), create the real accounts with `create-user.ts` (the user runs it or confirms), and deploy the app.
  - Done when: the production URL works for all 3 editors and is readable without login.

- [ ] **7.5 Handover docs**
  - Do: README covering setup, env vars, the emulator workflow, adding a team member, replacing team photos (`public/team/`), adding categories (if ever), deploying, backups (`gcloud firestore export`), and re-running the Notion migration.
  - Done when: the README has been reviewed and the Definition of Done checklist below is fully ticked.

---

## Definition of Done (from the brief)

- [ ] Runs locally and is deployed
- [ ] Ian, Luna and Indi log in with separate accounts
- [ ] Unauthorised visitors cannot edit anything
- [ ] Anyone (including the coach) can view the site, blog, planning and time tracking without logging in
- [ ] Team members can create and edit posts
- [ ] The editor feels Notion-like (slash menu, drag handles, image upload, tables, code)
- [ ] Posts support the UX / Design / Development categories
- [ ] Additional tags can be created inline and used
- [ ] Posts can be filtered (category, tags, author, date) and searched
- [ ] Every post shows its author and contributors
- [ ] Time can be registered per person per day
- [ ] Time entries can be linked to posts and tasks
- [ ] Team time totals are correct (tested)
- [ ] Tasks can be created, assigned and updated
- [ ] Tasks use Not started / In progress / Done
- [ ] Tasks can be filtered by category, tag and assignee
- [ ] Notion posts and tasks are migrated (with a report)
- [ ] The homepage shows the team and recent posts
- [ ] All important workflows pass e2e without errors
- [ ] The design is clean, polished and approved by the team
