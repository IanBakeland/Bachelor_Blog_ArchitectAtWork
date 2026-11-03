# Progress log

## 2026-11-03

- 0.1 Repository bootstrap: git init, .gitignore, README stub, docs skeleton.
- 0.2 Prerequisites recorded in decisions.md: name "Bachelorproef Blog: Architect@work"; emulators, Vercel and emails-later taken as defaults (user did not pick an option).
- Firebase project `architect-at-work` set up via console: Auth (email/password), Firestore europe-west1, web app registered. Storage blocked until Blaze upgrade (user).
- Images moved from Firebase Storage to Vercel Blob (no card needed). AGENTS.md and PLAN.md updated; see decisions.md.
- 1.1 Astro 7.4 docs read; conventions note added to decisions.md (rendering, middleware, Actions, Zod 4, astro:env, islands, v6/v7 gotchas).
- 1.2 Notion inventory written to notion-migration.md: 1 root page, Blog (5 rows), Planning (19 rows); 12 open questions. Read-only; SQL query mode unavailable (needs Notion Business).
- 1.3 data-model.md written; posts get aiUsed/aiNotes, notionExtra; tag ID = slug; roles Development/UX/Design. AGENTS.md §1/§4 updated.
- 1.4 Astro 7.4.5 scaffolded (output server, React, Vercel), ESLint 10 flat + Prettier, Vitest, Playwright config, tsx. check/lint/test/build pass; dev serves placeholder. Node bumped to 22.23.4 (Astro minimum), pinned in .nvmrc. npm audit: 17 transitive advisories in build/lint tooling (eslint minimatch, @vercel/routing-utils path-to-regexp); only "fix" is a 3-major downgrade of the adapter, so left as is.
- 1.5 firebase.json/.firebaserc, deny-all firestore.rules, astro:env schema, .env.example, admin + client SDK init (emulator-aware). `npm run emulators` starts Auth + Firestore (export on exit works); `npm run smoke` passes; no secrets in dist. Installed OpenJDK 21 (firebase-tools 15 needs Java 21). Phase 1 complete.
- 2.1 tokens/base/typography/prose CSS, /dev/ui style guide (hero, type, colour, space, post sample). Screenshots in docs/screenshots (no overflow, no console errors). AA contrast unit test: 45 pairs pass. /dev/ui is public until auth exists (Phase 3).
- 2.2 Design approved by user. Added dark mode (system default + saved toggle), BaseLayout (fonts, styles, theme bootstrap, SITE_NOINDEX), ThemeToggle. Verified in Chromium: system dark → dark, toggle switches and persists across reload. Contrast AA in both themes (90 checks).
- 2.3 All UI components built (React, static or island), shown on /dev/ui with an interactive playground. Duration helpers + tests. e2e keyboard tests (combobox create/select, dialogs, confirm focus, theme toggle, mobile menu): 12/12, stable over 3 runs.
- 2.4 BaseLayout/AppLayout, sticky Header (active nav, editor actions, account menu, <900px menu via popover), Footer, 403/404. Screenshots at 1440/1024/768/390: no overflow, no errors. Fixed: EmptyState action must be a named slot from .astro; duplicate Toaster. Screenshot script now also catches Vite error overlays and page errors.
- 3.1 Login page, /api/auth/session (POST/DELETE), middleware with route guards, logout. e2e: login→next, refresh keeps session, logout, editor page redirects, outsider (no claim) refused, wrong password message, public pages without edit controls, forged token 401. 28/28 via `npm run test:e2e` (fresh emulators). Found and fixed test races where `/login?next=X` also matched the target URL.
- 3.2 create-user.ts (generated or hidden-prompt password, claims, users doc without email) and seed-team.ts. Emulator: 3 accounts created; re-run updates, still 3 auth users + 3 docs. README "Adding a new team member".
- 3.3 Real firestore.rules + 3 composite indexes. `npm run test:rules`: 21/21 (verified by mutation: weakened rules → 3 failures). /api/upload with uploadPolicy (18 unit tests) and 4 e2e request tests (anonymous 401, wrong folder 403, non-image 400, wrong event 400). All e2e 36/36. Real upload untested until a Blob token exists (needs Vercel account).
- 3.4 Domain models, Zod schemas (common/tag/post/task/timeEntry), repos for all 5 collections, requireEditor guard, tags.list/tags.create actions. e2e through /_actions: editor creates tag (verified in emulator), different case returns the same doc, empty name 400, anonymous 401. slugify unit-tested. e2e 42/42.
