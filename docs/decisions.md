# Architecture decisions

> Format: date — decision — reason — alternatives.

## 2026-11-03 — Prerequisites (PLAN 0.2)

- **Project name:** "Bachelorproef Blog: Architect@work" (user). No logo or brand colour given; the palette is proposed in step 2.1.
- **Firebase:** no project yet. All development runs on the Firebase Emulator Suite. The user creates the project before deploy and provides the public web config; the service account only goes into the host's secret env vars. *(Recommended default; user did not pick an option.)*
- **Hosting:** Vercel with `@astrojs/vercel`, per AGENTS.md §2. Alternative: Firebase Hosting + Functions (needs Blaze, more setup). *(Recommended default; user did not pick an option.)*
- **Editor emails:** provided by the user (2026-11-03), Howest student addresses. Kept out of the repo on purpose (public-data rule, AGENTS.md §5); used only when running `create-user.ts` at step 7.4. Emulator accounts use placeholder emails.
- **Firebase plan:** Cloud Storage for Firebase now requires the **Blaze** (pay-as-you-go) plan for new projects; Spark no longer includes it. The user creates the project on Blaze with a low budget alert. At this scale cost is expected to be ~€0.

## 2026-11-03 — Firebase project created

- Project ID `architect-at-work`. Email/Password sign-in enabled (passwordless link off). Firestore Standard edition, `(default)` database in `europe-west1`, production mode (deny all). Web app `architect-at-work-web` registered; its public config is in the local `.env` (gitignored).
- **Pending (user):** upgrade to Blaze with a budget alert, then enable Storage (console says it requires a billing account); generate the service account key at deploy time.

## 2026-11-03 — Images in Vercel Blob instead of Firebase Storage

- **Decision:** store images (post images, covers, avatars) in Vercel Blob on the free Hobby plan. Firebase stays on the free Spark plan for Auth and Firestore.
- **Reason:** Cloud Storage for Firebase now requires the Blaze plan (billing account + card). The team does not want to link a card. Vercel Blob Hobby is free without a card (1 GB stored, 10 GB transfer, 2,000 uploads per month); going over blocks uploads instead of charging. We already host on Vercel, so no extra service.
- **How:** browser upload via `@vercel/blob/client`; `/api/upload` (`handleUpload`) issues tokens only to logged-in editors, for `image/*`, ~10 MB, under `posts/`, `covers/`, `avatars/{uid}/`. This replaces Storage Rules. Local dev uses a separate free dev Blob store (no emulator exists).
- **Alternatives:** Firebase Storage on Blaze (needs a card); Cloudinary free tier (extra account/service); base64 in Firestore (1 MB doc limit).
- Supersedes the "Firebase plan: Blaze" note above: the project stays on Spark.

## 2026-11-03 — Astro conventions we follow (PLAN 1.1)

Checked against docs.astro.build for **Astro 7.4** (latest; `@astrojs/vercel` 11, `@astrojs/react` 7). Requires Node ≥ 22.12 (local: 22.20).

- **Rendering:** `output: 'server'` with `@astrojs/vercel` (`import vercel from '@astrojs/vercel'`). Pages render on demand by default; purely static pages opt in with `export const prerender = true`. Response headers/cookies are set at page level only, never in components or layouts.
- **Middleware:** `src/middleware.ts`, `export const onRequest = defineMiddleware(...)` from `astro:middleware` (named export, not default). It verifies the session cookie and sets `context.locals.user` (typed via `App.Locals` in `src/env.d.ts`), and redirects anonymous visitors away from editor routes. Middleware also runs at build time for prerendered pages, so it skips cookie work when `context.isPrerendered`. Use `sequence()` only if a second middleware appears.
- **Mutations = Actions:** all in `src/actions/` (`index.ts` exports `server`, grouped by domain: `posts`, `tasks`, `timeEntries`, `tags`, `users`). `defineAction({ input, handler(input, context) })`, JSON by default, `accept: 'form'` only for real HTML forms. Actions are public endpoints (`/_actions/...`), so **every handler checks `context.locals.user?.role === 'editor'` itself** and throws `ActionError({ code: 'UNAUTHORIZED' })`; middleware gating is not a substitute. Clients call `actions.x()` and handle `{ data, error }` + `isInputError()`. Server pages use `Astro.callAction()`.
- **Validation:** Zod 4 from `astro/zod` (not `astro:schema`, deprecated). Zod 4 syntax: `z.email()` not `z.string().email()`, `{ error: ... }` not `{ message: ... }`. Shared schemas live in `src/lib/validation`.
- **Env:** `astro:env` schema in `astro.config.mjs` with `envField`. Firebase web config = `context: 'client', access: 'public'` (import from `astro:env/client`). Service account, Blob token, cookie name = `context: 'server', access: 'secret'` (import from `astro:env/server`, server code only). Client + secret is not allowed by Astro, which is what we want. Scripts in `scripts/` cannot use `astro:env` and read `process.env` directly.
- **Islands policy:** React only where interactivity is needed (editor, Kanban, blog filters, time quick-add, dialogs/toasts). Default `client:load` for above-the-fold tools, `client:visible` for below-the-fold, `client:idle` for global UI like quick-add, `client:only="react"` for TipTap (browser-only). Props must be serializable (no functions); Astro content goes in as `children`.
- **Sessions:** we do **not** use Astro's built-in `session` (needs a storage driver); the Firebase httpOnly session cookie is enough.
- **v6/v7 gotchas:** the Rust compiler errors on unclosed tags and doesn't fix invalid nesting, so write valid HTML. `compressHTML` defaults to `'jsx'`, so add `{" "}` between adjacent inline elements where a space matters. `src/fetch.ts` is reserved. `import.meta.env` values are never coerced, another reason to use `astro:env`.
- Not read in depth: the beginner tutorial (pages/layouts/components basics); conventions above come from the reference guides.

## 2026-11-03 — Data model after the Notion inventory (PLAN 1.3)

- **AI disclosure:** posts get `aiUsed: boolean` (default false) and `aiNotes?: string`, from Notion's "AI used"/"AI notes" (user approved).
- **Milestone and Week → tags**, not separate fields (user approved).
- **Thesis role labels:** Ian = Development, Luna = UX, Indi = Design (user). Stored in `users.thesisRole`; still never used as a post category.
- **`notionExtra`** map on posts and tasks for migrated properties without a target field (was only mentioned in §9).
- **Tag ID = slug of the name**, so case-insensitive uniqueness is enforced by Firestore itself instead of app code.
- AGENTS.md §1 and §4 updated to match; details in `docs/data-model.md`.

## 2026-11-03 — Firebase tooling (PLAN 1.5)

- `firebase-tools` is a **devDependency** (not a global install), so every teammate runs the same CLI version via `npm run emulators`.
- firebase-tools 15 requires **Java 21+** for the Firestore emulator. Ian's machine: OpenJDK 21 via Homebrew, registered in `~/Library/Java/JavaVirtualMachines` (Zulu 17 stays installed).
- Admin init lives in `src/lib/server/admin-init.ts` and takes plain options, so the Astro server (values from `astro:env`) and `scripts/` (values from `process.env`, since `astro:env` doesn't work there) share one implementation. `firebase-admin.ts` is the only place that wires it to `astro:env`.
- The client SDK only initialises Auth (sign-in → ID token). No client Firestore yet, since all reads are server-side.
- `SESSION_COOKIE_NAME` is server/public with default `session` (not a secret). `BLOB_READ_WRITE_TOKEN` and `FIREBASE_SERVICE_ACCOUNT_BASE64` are server secrets, optional until they are needed.

## 2026-11-03 — Visual identity proposal (PLAN 2.1, awaiting sign-off in 2.2)

- Fonts: **Newsreader** (display) + **IBM Plex Sans** (UI/body) + **IBM Plex Mono** (metadata). Plex Sans/Mono share a technical "lab" feel; Newsreader adds the editorial voice.
- Palette and patterns as in `docs/design-system.md`. AA contrast is enforced by a unit test instead of a one-off check.
- Astro dev toolbar disabled (`devToolbar.enabled: false`) so screenshots show the real page.
- `scripts/screenshot.ts` takes the 1440/390 screenshots and reports horizontal overflow and console errors.

## 2026-11-03 — Design sign-off + dark mode (PLAN 2.2)

- User approved the visual identity and asked for a **dark mode**: system preference by default, plus a toggle.
- Implementation: `data-theme` on `<html>` set by an inline script in `BaseLayout` before first paint (saved choice → system). One dark block overriding semantic tokens only, so no `prefers-color-scheme` duplicate. No-JS visitors get light. Toggle is a plain `.astro` component with a small script (no React island needed).
- Contrast test now checks both themes (90 checks, all AA).
- Added `SITE_NOINDEX` (server/public, default `true`) to the env schema; `BaseLayout` emits `robots noindex` when set (AGENTS.md §5).

## 2026-11-03 — Components and layout (PLAN 2.3, 2.4)

- **UI components are React-only.** Astro renders React components without a `client:*` directive as static HTML with zero JS, so one implementation serves static pages and islands. Rejected: parallel `.astro` + `.tsx` versions (double maintenance).
- **Plain CSS per component** (`button.css`, `field.css`, …) with BEM-ish class names, imported by the component. No CSS Modules: `.astro` pages can reuse the classes (e.g. `buttonClass()` on a link).
- **Native platform first:** `<dialog>` for modals, the **popover API** for the account and mobile menus (no JS, light-dismiss and Esc built in), `<input type="date">`, native `<select>`.
- **Toasts across islands** go through a `window` CustomEvent to a single `<Toaster client:load>` in AppLayout. `client:load` (not idle) so a toast fired at page load isn't lost.
- `src/config/team.ts` holds the static team list (footer, future seed script); live profile data will come from Firestore.
- `Astro.locals.user` is typed (`src/env.d.ts`) and read by AppLayout; it stays undefined until the session middleware lands in Phase 3. The account menu's "Log out" button (`data-logout`) gets its behaviour then.
- e2e tests wait for `astro-island[ssr]` to disappear before interacting (hydration race found while testing).

## 2026-11-03 — Session auth (PLAN 3.1, 3.2)

- **Client auth keeps nothing:** `initializeAuth(app, { persistence: inMemoryPersistence })`, sign in, send the ID token to `/api/auth/session`, then `signOut()`. The httpOnly cookie is the only session; no tokens in IndexedDB/localStorage.
- **Session creation requires** a verified, non-revoked ID token, a sign-in in the last 5 minutes, and the `editor` claim. An account created with the public API key (no claim) gets 403, so Firebase "sign up" can't be abused.
- **Cookie:** httpOnly, SameSite=Lax, Secure in production, 14 days. The POST only accepts JSON (no cross-site form posts).
- **Middleware** verifies with `checkRevoked: true` (one Auth call per logged-in request; acceptable for 3 editors) and reads `users/{uid}` for the header. Editor pages redirect to `/login?next=…`; `next` is checked by `safeNext()` against open redirects. Logged-in responses get `Cache-Control: private, no-store`.
- **Logout** revokes refresh tokens, so every session of that user ends (all devices). e2e therefore uses a separate account for the logout test.
- `/dev/*` is editor-only, as AGENTS.md §8 asks.
- `create-user.ts` generates the password by default (shown once) or prompts with hidden input. `seed-team.ts` syncs `team.ts` metadata onto existing profiles; it can't create accounts because emails aren't in the repo.
- Emulator accounts for local work: `ian@ / luna@ / indi@example.test`.

## 2026-11-03 — Security rules and uploads (PLAN 3.3)

- **Firestore rules** follow AGENTS.md §5: default deny; public read for `users`, `tasks`, `timeEntries`, `tags` and *published* `posts`; drafts editor-only (visitor list queries must filter `status == 'published'`). Editor-only writes with full field validation: `hasAll`/`hasOnly` key lists, enums, `YYYY-MM-DD` days, duration 1–1440 int, slug pattern, `authorId == auth.uid` and `createdBy == auth.uid` on create, immutable `authorId`/`createdBy`/`createdAt`, `createdAt/updatedAt == request.time`. Time entries must point at an existing user. Tag doc ID must equal its slug. Users: an editor may only change their own `photoUrl`.
- Public read is written as an unconditional `allow read;` (intended: the coach reads without login). There is no `if true` and no unconditional write anywhere.
- **Rules tests** (21) run on a separate `demo-architect-rules` project so they never wipe dev data; `singleProjectMode` removed from `firebase.json` to allow that. A mutation check (weakening two rules) made 3 tests fail, so the tests are real.
- **Uploads:** `uploadPolicy()` (pure, unit-tested) decides before Blob is contacted: editors only, `posts/` and `covers/` (flat) or the user's own `avatars/{uid}/`, raster image extensions only. **SVG is excluded** (can carry scripts). The token itself limits content type (JPEG/PNG/WebP/GIF/AVIF) and size (10 MB), so Blob enforces it even if a client lies. `addRandomSuffix` prevents overwrites. Without `BLOB_READ_WRITE_TOKEN` the endpoint answers 503.
- Composite indexes from `docs/data-model.md` are now in `firestore.indexes.json`.

## 2026-11-03 — Repositories and actions (PLAN 3.4)

- `src/lib/models.ts` holds client-safe domain types (Dates, not Timestamps). Repos convert with one `fromDoc()` helper; that cast is the single trusted boundary, since writes are validated by Zod (actions) and rules.
- Repos are thin, function-based modules (no classes or generic base repo): `users`, `posts` (meta queries use `select()` so lists never load `content`), `tasks`, `timeEntries`, `tags`.
- **Tag uniqueness** is a transaction on `tags/{slug}`: an existing slug returns the existing tag (`created: false`), so inline-create can't make "Research" and "research".
- Zod 4 schemas in `src/lib/validation/` accept only user-editable fields. `authorId`, `createdBy`, timestamps and derived text are set on the server.
- `requireEditor(context)` (`src/actions/guard.ts`) is the first line of every action; unauthenticated calls get 401 (`UNAUTHORIZED`).
- Note: Astro only registers `src/actions/` at dev-server start; restart `npm run dev` after creating it.

## 2026-11-03 — Profile page (PLAN 3.5, in progress)

- `/profile` (editor-only) shows name, thesis role, platform role and the email from Firebase Auth (rendered only for that user; never stored in Firestore).
- Photo: browser uploads straight to Vercel Blob (`avatars/{uid}/<slug>.<ext>` via `/api/upload`), then `users.updatePhoto` saves the URL. The action only accepts `https://<store>.public.blob.vercel-storage.com/avatars/{own uid}/…` (`isOwnAvatarUrl`, unit-tested), so nobody can point their avatar at someone else's file or another site. The page reloads after saving so the server-rendered header shows the new photo.
- Password reset uses Firebase's reset email (client SDK).
- The placeholder homepage already lists the active team from Firestore (with photos); Phase 5 builds the real homepage around it.
- `vite.optimizeDeps.include` pre-bundles `firebase/app`, `firebase/auth`, `@vercel/blob/client`: otherwise the dev server force-reloads a page the first time it sees them, which broke e2e on a cold cache.
- 2026-11-03 update: dev Blob store `architect-at-work-dev` (Public) created by the user on the Vercel Hobby plan. Its `BLOB_READ_WRITE_TOKEN` was copied from the dashboard's Copy button straight into the local `.env` via the clipboard (never displayed or committed). A production store follows at deploy (7.4).

## 2026-11-03 — Content pipeline (PLAN 4.1)

- **TipTap 3.32** (stable v3). One schema list in `src/lib/content/extensions.ts`: StarterKit (H1–H3, lists, quote, HR, bold/italic/underline/strike/code, link limited to http/https/mailto, undo/redo) with its code block replaced by **CodeBlockLowlight** (`lowlight` common languages), TaskList/TaskItem, TableKit, and a custom **Figure** node.
- **Figure** = block image with editable inline caption and a width (25/50/75/100%). Markdown form: `![alt](src "caption")` on its own line, via a custom block tokenizer. Width isn't expressible in Markdown and resets to 100% on import (JSON is the source of truth).
- **HTML:** `@tiptap/static-renderer` (no DOM, no editor). Code highlighting is an editor plugin, so the renderer highlights code blocks explicitly with the same lowlight instance (`hast-util-to-html`). Checklists render read-only.
- **Markdown:** the official `@tiptap/markdown` `MarkdownManager` (`serialize`/`parse`), no hand-written converter. It's marked "early release"; the round-trip tests guard upgrades.
- **Sanitising before render** (`sanitizeDoc`): drop links that aren't http(s)/mailto/relative and figures whose `src` isn't https. Text is always escaped by the renderer (tested).
- Tests: a fixture with every block and mark round-trips JSON → MD → JSON (structure, text, marks, levels, language, checked, link href, image src/alt/caption) and MD → JSON → MD is stable; HTML is file-snapshotted (`tests/fixtures/__snapshots__/full-post.html`).

## 2026-11-03 — Editor and post form (PLAN 4.2, 4.3)

- **Editor** (`src/components/editor/`, React, loaded lazily inside the PostForm island with `client:only="react"`): shared schema + node views (Figure with corner resize snapping to 25/50/75/100% + keyboard ←/→, caption, alt text; CodeBlock with language picker), Placeholder, `@tiptap/markdown`, a `/` slash menu (`@tiptap/suggestion` + `@floating-ui/dom`), BubbleMenus for marks/links and table rows/columns, the official block DragHandle, paste/drop image upload with progress, Markdown paste (detected by pattern) and `.md` import/export.
- **Drag handle** needs `@tiptap/extension-collaboration`, `@tiptap/y-tiptap`, `yjs`, `y-protocols` as required peer deps (~70 KB, editor-only bundle). Accepted over a hand-written drag implementation.
- **Link autolink off**: with autolink on, TipTap makes links "inclusive" and text typed after a link joins it. Pasted URLs are still linked.
- **Bug found and fixed (with regression test):** closing the link field left ProseMirror's selection on the linked text and TipTap's `focus()` is deferred one frame, so the next keystrokes either replaced the text or were lost. Fix: `editor.view.focus()` synchronously + collapse the selection before React unmounts the input.
- **Post actions** (`posts.create/update/delete`): the server validates the content against the schema (`isValidDoc`), derives `contentMarkdown`/`searchText`, sets `authorId` (never changes on update), `updatedBy`, timestamps, de-duplicates tags/contributors (author is never a contributor). Slug: unique on create; follows the title only while a post is a draft, fixed once published. Cleared optional fields (cover, date, AI notes) are deleted, not kept.
- **Publication date** is a Brussels calendar day in the form and a Timestamp at 12:00 UTC in Firestore (`src/lib/time/dates.ts`, unit-tested around midnight and DST).
- **PostForm**: save bar with "Unsaved changes / Saved · HH:MM", Ctrl/Cmd+S, `beforeunload` guard, debounced localStorage backup with a restore/discard prompt when it's newer than the saved version, delete with ConfirmDialog, toasts. New posts switch the URL to `/blog/{id}/edit` with `history.replaceState` (no reload).
- `/blog/[slug]`: drafts return 404 to visitors (not 403, which would reveal that the post exists).

## 2026-11-03 — Post page (PLAN 4.4)

- `/blog/[slug]` renders SSR HTML from JSON: category + tags, title, excerpt, cover, author + contributors, publication date, "updated" (only when it differs), time logged (sum of `timeEntries` with this `postId`), AI disclosure + notes; below: time entries table and linked tasks with status. Editors get Edit / Export .md / Delete (small island with ConfirmDialog). Drafts show a banner for editors and 404 for visitors.
- Headings get stable ids (`headings()` in `src/lib/content/toc.ts`, same algorithm for TOC and renderer); a table of contents appears from 3 H2/H3 headings on (sticky side column on desktop, box above the text on mobile). Without TOC the reading column is centred.
- Names resolve against **all** users (`listUsers`), not only active ones, so posts and entries by a former member keep their author. Pickers still use active users.
- `/api/export/[id].md`: YAML front matter (title, date, category, author, contributors, tags, ai_used, excerpt) + `# Title` + body. Published = public; drafts only for editors (404 otherwise).

## 2026-11-03 — Blog overview (PLAN 4.5)

- `/blog` loads published posts' **metadata + `searchText`** with `select()` (never the content JSON; `searchText` capped at 20k chars per post) plus per-post time totals, and hands them to one `BlogExplorer` island (`client:load`, so the list is server-rendered too).
- Filter logic is a pure function (`src/lib/blog/filter.ts`, 12 unit tests): categories OR, tags OR/AND, person = author **or** contributor, inclusive date range, search = every word must appear in title/excerpt/body, sort newest/oldest/title. Filters combine with AND.
- All state lives in URL params (`q, cat, tag, mode, by, from, to, sort, view`), defaults omitted, junk ignored; `history.replaceState` keeps links shareable without filling the back stack on every keystroke (search is debounced 200 ms).
- Only tags and people that occur in published posts are offered as filters. Category toggles always show all three.
- On small screens the filter panel starts collapsed unless filters are active.
- Playwright now has `actionTimeout: 10s`, so a stuck action names itself instead of a silent 30 s test timeout. e2e tests clean up the posts they create.

## 2026-11-03 — Homepage (PLAN 4.6)

- Hero: the team's real research question (`SITE.researchQuestion`, from their Notion post) instead of placeholder copy. The graphic is a **real activity timeline**: one slot per week since the first logged time or published post (bars = hours, circles = posts, current week in the Design accent), fixed spacing for ≥ 12 slots with a dashed "still to come" axis. No thesis end date is invented.
- Progress numbers (hours, published posts, tasks done / in progress) come from `progressStats()` over live Firestore reads on every request; drafts never count. Recent posts: the 6 newest published, via a shared `PostCard` that the blog gallery now also uses. Team: active users with photo or initials avatar (the initials avatar is the placeholder; no stock photos in `public/team/`).
- The integration test compares the rendered numbers with a fresh Firestore count using `expect.poll`, because other e2e files change data in parallel.
- Screenshots used temporary emulator-only demo data (`demo: true`), removed right after.

## 2026-11-03 — Chart colours (start of PLAN 5.2/5.3)

- Ran the dataviz palette validator (lightness band, chroma floor, CVD separation, contrast) for the charts. Umber/moss person colours read as grey in charts and the category colours failed the band/chroma checks.
- **Person colours** adjusted (light: umber #9a5518, plum #7a3d77, moss #4f7426; dark: #b56e36, #a969a5, #648940) and now differ per theme; avatar initials use `--avatar-ink` (white in light, ink in dark), AA-tested.
- **Category text tokens unchanged** (teal can't be both AA text on sunken paper and above the chroma floor). Charts use new `--chart-ux/-design/-development` tokens with the same hues, validated in both themes.

## 2026-11-04 — Time logging and overview (PLAN 5.2, 5.3)

- **One Log time dialog** (`QuickLogTime`, mounted once by AppLayout for editors, `client:idle`). Opened by the header link (`data-log-time`, falls back to `/time-tracking?log=1` without JS), the **T** shortcut (ignored while typing), and `app:log-time` events from other islands (edit an entry, pre-link a post/task). Fastest path: click → type hours (field is focused) → Enter = 3 interactions. Post/task/person/category sit in a collapsed section; picking a post or task pre-fills the category unless the user chose one.
- Typed window events (`src/lib/client/events.ts`): `app:log-time`, `app:time-saved`, `app:time-deleted`. Pages listen and update totals without reloading.
- **Actions** `timeEntries.options/create/update/delete`: editor-only; person, post and task must exist; category defaults to the post's, then the task's; a date after today (Brussels) is refused with `FUTURE_DATE` until the user confirms. Cleared optional links are deleted on edit. `createdBy` comes from the session.
- **Overview** `/time-tracking`: one island over all entries (small volume: ~3 people × days). Period (this week / this month / all / custom) + member in URL params. Team + per-member totals, weekly stacked chart (hand-built SVG: 2px gaps, rounded data ends, legend + total labels, hover tooltip, "Show as table"), per category (`--chart-*` tokens) and per month bars with values as text, daily day × member table with totals, sortable entries (50 shown, "Show all"), CSV export (RFC 4180; category resolved like the totals). Visitors never see draft titles.
- `Combobox` got a `single` mode for picking one post/task.

## 2026-11-04 — Tasks and planning views (PLAN 5.4, 5.5)

- **Task actions** `tasks.create/update/move/delete` (editor-only, Zod). Assignees and related post must exist. New cards go to the bottom of their column; `move` only changes status + order. **Fractional ordering** (`orderBetween`): a dropped card gets a number between its neighbours, so no other card is rewritten. Cleared optional fields are deleted.
- **Deleting a task never deletes logged time**: linked entries are kept and their `taskId` removed in the same request; the confirmation says how much time stays. (Part of 5.6's integrity rule, done here because delete lives here.)
- `/planning?view=board|list|calendar` is one `PlanningApp` island over all tasks (small collection). Shared filters (category, status, assignee incl. "My tasks", tags, search) are a pure function and live in the URL.
- **Board:** `@dnd-kit/core` + `sortable` 6.x/10.x. Pointer drag (6px activation, so the title stays clickable) and keyboard drag (Space pick up, arrows, Space/Enter drop, Esc cancel); screen-reader announcements use task titles and column names. Optimistic update, rollback + toast if the server refuses. Inline "+ Add task" per column (assigned to me). Visitors get the same board without DndContext, buttons or drag attributes. `DndContext id` fixed to avoid an SSR hydration mismatch.
- **List:** sortable table with inline status select (editors). **Calendar:** month grid by due date + "Next 14 days"; undated tasks are counted, not hidden silently.
- Bugs found by tests and fixed: Escape in a combobox inside a dialog closed the whole dialog; opening the delete confirmation cleared the task so delete did nothing; editors who aren't "active" couldn't assign themselves.

## 2026-11-04 — Posts ↔ tasks ↔ time (PLAN 5.6)

- **Integrity rule: time entries are never deleted as a side effect.** Deleting a post unlinks its time entries (`postId`) and tasks (`relatedPostId`); deleting a task unlinks its entries (`taskId`). Both in one batch before the delete; the confirmation says so and the toast reports the counts. Rationale: logged hours are mandatory thesis evidence; a dangling reference is worse than an unlinked entry, so "keep" always means "keep and unlink".
- Post editor side panels (`PostLinks`): **Time** (entries on this post, edit, "Log time on this post" pre-linked via `app:log-time`) and **Tasks** (link existing with `tasks.link`, unlink, create a new task already linked and assigned to me). Only for saved posts.
- The task dialog lists its time entries and updates live when time is logged from it; task cards link to their related post; the post page shows linked tasks and time (4.4).
- Fixed: the "new task" input was a nested `<form>` inside the post form, so "Add" submitted the post form. Now a plain input (Enter) + button.

## 2026-11-04 · Security review (PLAN 7.2)

**Checked and passing**

- Rules tests: 21/21 against the emulator (anonymous, editor, wrong-author, drafts, users, unknown collections).
- Direct Firestore REST calls as an anonymous client (emulator, real rules): create/update/delete on `posts`, `tasks`, `timeEntries` → 403; reading a draft → 403; listing all posts → 403; unknown collection → 403; reading a published post → 200.
- All 15 Actions call `requireEditor()`. No component or `src/lib/client` file imports server code; `firebase-admin` is only reached through `src/lib/server/**` (server-only page frontmatter, middleware, actions).
- Session cookie: `httpOnly`, `SameSite=Lax`, `Secure` in production, `path=/`, 14 days; verified with `checkRevoked: true`. Logout revokes refresh tokens.
- Astro's origin check is on (default): a cross-site form POST to an Action → 403.
- Build output (`dist/`, `.vercel/output/`): the actual values of `BLOB_READ_WRITE_TOKEN` and `FIREBASE_SERVICE_ACCOUNT_BASE64` appear nowhere. The only "PRIVATE KEY" strings are input checks inside libraries (`jose`, `google-gax`, `firebase-admin`), not keys.
- `<meta name="robots" content="noindex">` is emitted (`SITE_NOINDEX` default).
- Drafts never reach visitors (e2e `workflows.spec.ts`): not on `/`, `/blog`, search, `/planning`, `/time-tracking`, the post URL or the Markdown export, also not through a linked task or time entry.

**Fixed**

- The "hide draft titles from visitors" filter was duplicated in `planning.astro` and `time-tracking.astro`, which queried Firestore directly. It now lives once in `listPostLinks(includeDrafts)` in `src/lib/server/repos/posts.ts` (layering rule: pages → repositories).

**To repeat after deploy (7.4):** the anonymous REST write/draft-read attempts against production (`firestore.googleapis.com`) once the rules are deployed, and the cookie flags on the HTTPS domain.

## 2026-11-04 — Pin `jose` 5 under `jwks-rsa` (npm override)

- **Decision:** `package.json` `overrides: { "jwks-rsa": { "jose": "^5.10.0" } }`.
- **Reason:** on Vercel every request failed with `ERR_REQUIRE_ESM`: `firebase-admin` → `jwks-rsa@4` does `require('jose')`, and jose 6 is ESM-only. Node 22 can `require()` ESM locally, but Vercel's function loader can't. jose 5 ships a CommonJS build and has the same `importJWK`/`exportSPKI` API that jwks-rsa uses. Reproduced locally with `node --no-experimental-require-module`.
- **Alternatives:** bundling firebase-admin into the server build (heavy, gRPC issues); waiting for an upstream fix. Remove the override once Vercel's runtime supports `require(esm)` or jwks-rsa ships CJS-compatible.

## 2026-11-04 — Redesign: "Thesis Blog"

- **Decision:** new look and branding at the team's request: name "Thesis Blog" (× Architect at Work), Geist / Geist Mono / Instrument Serif (accent word), neutral cool palette with one vermilion accent (`--accent`), rounded radius scale (8/14/22px + pills), soft shadows, floating glass navbar, Canvas 2D "data web" hero, featured newest post, reading progress, code copy button, prev/next post links. AGENTS.md §8 and `docs/design-system.md` rewritten.
- **Reason:** the "lab notebook" look (serif, beige paper, 2–6px radii, ink rules) felt dated and too sharp to the team. Content, routes and functionality stay the same.
- **Kept on purpose:** semantic token names (`--color-bg` etc.) so the ~2,500 lines of component CSS restyle through tokens; category and status colours (they encode meaning in charts and the board); plain CSS only. The blog overview still defaults to the list view (functionality unchanged); the gallery shows the newest post as a wide card.
- **Reading progress and section reveals** use CSS scroll-driven animations (`animation-timeline`), no JS; browsers without support simply show no bar/fade.
- **Alternatives:** Three.js for the hero (rejected: a large dependency for ~3,000 dots); a JS scroll listener for the progress bar (rejected: CSS does it).

## 2026-11-04 — Image upload limit 50 MB

- **Decision:** raised the upload limit from 10 MB to 50 MB at the team's request. One constant, `src/config/uploads.ts`, feeds the browser check, the Blob token (`maximumSizeInBytes`) and every hint in the UI.
- **Trade-off:** images are served at their original size, so a 40 MB photo is a 40 MB download for every reader (slow on phones) and fills the Vercel Blob Hobby quota faster. Resizing/compressing on upload would remove both problems; not built yet.

## 2026-11-04 — Figma embeds in posts

- **Decision:** a `figmaEmbed` block (`src/lib/content/figma.ts`, in the shared schema). It stores the normal Figma share link; the iframe `src` is derived as `https://embed.figma.com/{design|proto|board|slides|deck}/<key>?embed-host=thesis-blog` (+ `node-id` etc.), per Figma's Embed Kit 2.0 docs. Editor: `/figma` in the slash menu → paste link → preview. Markdown: `[View in Figma](url)` on its own line (round-trips).
- **Security:** only `https://(www.|embed.)figma.com/<type>/<key>` links are accepted (unit-tested against look-alike hosts and other schemes); `sanitizeDoc` drops any other embed before rendering, so stored JSON is never trusted. The iframe is sandboxed (`allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox`: Figma's own origin, no top navigation) and `loading="lazy"`.
- **Limitation:** the Figma file must be shared "Anyone with the link can view", or readers see Figma's login screen. Headless browsers get a 403 from Figma's CDN, so e2e checks the markup, not the rendered design.
- **Update (same day):** limit lowered to **25 MB** at the team's request. Too-large files get an error toast with a link to an online compressor (https://www.iloveimg.com/compress-image): `ImageProblem.link` in `src/lib/client/upload.ts`, `toast(message, tone, link)`.
- **Update:** back to **10 MB** (team decision, same day); the compressor link stays.

## 2026-11-05 — GSAP for interaction polish
- **Decision:** add `gsap` 3.15.0 (pinned; newest release older than two weeks) with ScrollTrigger, imported only via `src/lib/client/motion.ts`. Used for the burger icon, menu stagger, entrance/scroll reveals, the nav pill and counting totals. Requested by the team.
- **CSS stays first where it is enough:** hovers, presses, menu panel open/close (`@starting-style` + `allow-discrete`), editor menu pop-in, and page transitions (native cross-document view transitions, so no ClientRouter and no second lifecycle for scripts). The old CSS scroll-driven `.reveal` is replaced by GSAP `data-reveal` (one system, and it avoids the minifier issue).
- **Cost:** ~44 KB gzipped JS on every page (core + ScrollTrigger).
- **Rules:** opacity/transform only; never `visibility` (autoAlpha hid not-yet-revealed content from screen readers and tests); everything is skipped under `prefers-reduced-motion`; above-the-fold `data-enter` content is hidden by CSS until GSAP runs, with a 1.5 s CSS fallback if the script fails.
- **Alternatives:** Motion One / CSS only (lighter, but the team asked for GSAP and timelines for the burger); Astro ClientRouter (would need re-init of every script after navigation).

## 2026-11-09 — Fixed project start date
- **Decision:** project week 1 = the week containing `SITE.projectStart` (2026-10-28), used by the homepage timeline and the blog week groups.
- **Reason:** week numbers derived from the first activity shift when someone backdates an entry; the team gave a fixed start.
- **Alternatives:** first-activity week (previous behaviour), ISO calendar weeks.

## 2026-11-10 — Planning per week
- **Decision:** tasks get an optional `week` field (Monday of the planning week). The planning shows one week at a time; unfinished tasks from earlier weeks are carried over into the current week at read time (no writes), done tasks stay in their own week.
- **Reason:** the team plans week by week (they used 'Week N' tags in Notion); automatic carry-over means nothing open gets lost and no weekly 'move everything' step is needed.
- **Alternatives:** derive the week from due dates only (tasks without a due date would vanish); explicit 'move unfinished to next week' button (extra writes, easy to forget); keep 'Week N' tags (not navigable, no carry-over).

## 2026-11-10 — Post category optional
- **Decision:** a post has at most one primary category; 'None' is allowed.
- **Reason:** posts such as a coach meeting fit none of UX / Design / Development; forcing one makes the category filter and the time-per-category numbers misleading.
- **Alternatives:** a fourth category 'General' (changes the fixed category set, colours and the hero/legends); keeping it required (team asked to drop it). Meetings can still be grouped with a free tag such as 'Coach'.

## 2026-11-11 — RSS feed at /rss.xml, hand-written
- **Decision:** public RSS 2.0 feed of the 50 newest published posts, built by a small pure function (`src/lib/content/rss.ts`, unit-tested). No mailing.
- **Reason:** lets anyone (coach included) follow new posts in a feed reader or a free RSS-to-email service. About 40 lines, so no extra dependency.
- **Alternatives:** `@astrojs/rss` (extra dependency for the same output); email notifications via Gmail SMTP (needs an app password; not wanted for now).

## 2026-11-12 — Mail to the team when a post is published
- **Decision:** when a post goes from draft (or new) to published, `notifyPostPublished` (`src/lib/server/notify.ts`) sends one plain-text mail (BCC) to every active member via Gmail SMTP with `nodemailer` 8. Recipients come from Firebase Auth, so no emails are stored in Firestore or the repo. Edits to an already published post send nothing. Needs `GMAIL_USER` + `GMAIL_APP_PASSWORD` (server secrets); unset = no mail. A failed mail is logged and never fails the publish.
- **Reason:** team request. Gmail chosen by the team: no own domain is needed.
- **Alternatives:** Resend via the Vercel Marketplace (needs a verified domain to mail anyone but the account owner); RSS-to-email (already possible via /rss.xml, but every member must set it up).

## 2026-11-18 — Downloadable PDFs on a post
- **Decision:** a post can carry up to 5 PDFs (`attachments`), uploaded like covers: browser → Vercel Blob (`files/`, PDF only, ≤ 25 MB, token from `/api/upload`). The post shows them in a "Documents for this post" card under the cover with a Download button (`?download=1`, Blob sends `Content-Disposition: attachment`), plus "N downloads" in the byline and a "PDF" pill on overview cards. The URL must point to our own Blob host under `files/` (Zod), never an arbitrary link.
- **Reason:** team request: share a paper or document readers should read with the post.
- **Alternatives:** a PDF link inside the body (not clearly visible, no file card); allowing any file type (Office/zip files add risk for little gain; easy to extend in `upload-policy.ts`).

## 2026-11-20 — Video block in the editor
- **Decision:** new TipTap node `video` (`src/lib/content/video.ts`, attr `src`), inserted from the `/` menu ("Video") or the toolbar. Upload like images: browser → Vercel Blob (`videos/`, MP4/WebM/MOV, ≤ 20 MB since 2026-11-20 (was 50 MB), token from `/api/upload`). Readers get a native `<video controls preload="metadata">` (nothing downloads until they press play). Markdown: `[▶ Video](url)` on its own line, round-trips. Sanitizer drops non-https sources.
- **Reason:** team request: show screen recordings and prototype walkthroughs in a post.
- **Alternatives:** YouTube/Vimeo embeds (no upload limit, but another account and tracking); a video service like Mux (costs money; overkill for a few clips). Note: the Blob Hobby plan has 1 GB storage, so large clips fill it quickly; longer videos go to Vimeo (see below). Compress first (e.g. HandBrake).

## 2026-11-20 — Vimeo embed block
- **Decision:** new block `vimeoEmbed` (`/vimeo`), next to the uploaded `video` block. It stores the normal Vimeo link; the player URL (`player.vimeo.com/video/<id>?h=<hash>&dnt=1`) is derived from it, and only vimeo.com links are accepted (sanitizer + editor). `dnt=1` = no Vimeo tracking cookies for readers. Figma and Vimeo now share one node factory (`src/lib/content/embed.ts`) and one editor view (`EmbedView.tsx`); a new provider = one config object.
- **Reason:** team request: longer videos without filling the 1 GB Blob storage.
- **Alternatives:** replacing the upload block (short clips are easier to upload directly); YouTube (more tracking, ads).

## 2026-11-24 — Shared time entries (several people, one entry)
- **Decision:** a time entry has `userIds: uid[]` instead of one `userId`. Logging time together creates one entry; editing it can add or remove people. Every person is credited the full duration, so all totals stay person-hours (a 1h30 meeting for two = 3h team time, as before with two entries). Old entries are **not migrated**: the repo reads `userIds ?? [userId]`, and every save also writes `userId = userIds[0]` so older code (or a rollback) keeps working. Rules check up to 5 people (each is one `exists()` lookup).
- **Reason:** team request: joint work (coach meetings, workshops) appeared as several identical rows.
- **Alternatives:** a backfill script that adds `userIds` to every old entry (touches production data for no gain); splitting the duration between people (wrong for the mandatory per-person hours); merging old duplicate entries automatically (risky guessing which rows belong together).

## 2026-11-24 — Link prefetch instead of the ClientRouter
- **Decision:** `prefetch: { prefetchAll: true, defaultStrategy: 'hover' }` in `astro.config.mjs`. Every internal link starts loading its page on hover/focus. Page transitions stay the native cross-document view transitions (`@view-transition` in `base.css`).
- **Reason:** navigation felt like a reload because every page is server-rendered from Firestore; the wait is the server, not the missing SPA. Prefetch hides that wait with one line and no script lifecycle changes.
- **Alternatives:** Astro `<ClientRouter />` (every script would need re-init on `astro:page-load`, the editor's `beforeunload` guard would not fire on link clicks, and it is not faster); `viewport` strategy (Firestore reads for every visible link).

## 2026-11-25 — Link prefetch removed again
- **Decision:** removed `prefetch` from `astro.config.mjs` (reverts the 2026-11-24 entry).
- **Reason:** on 2026-11-25 production returned 500 on every page: Firestore `RESOURCE_EXHAUSTED` (Spark plan, 50k reads/day). Every page reads whole collections, so each hover-prefetch cost a full page of reads. Prefetch multiplied reads for pages nobody opened.
- **Alternatives:** prefetch only on header links (still extra reads per hover); Blaze plan (paid above the free tier); caching collection reads (bigger change, consider if quota is hit again).
