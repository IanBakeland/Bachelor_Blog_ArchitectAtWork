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
