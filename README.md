# Bachelor's Thesis Progress Platform

Collaborative progress platform (blog, planning, time tracking) for the Howest / DEVINE thesis team: Ian, Luna and Indi. Reading is public; only the team logs in.

- **Production:** https://bachelor-blog-architect-at-work.vercel.app
- **Stack:** Astro (SSR) on Vercel · Firebase Auth + Firestore (Spark plan) · Vercel Blob for images · TipTap editor · plain CSS
- **More:** `AGENTS.md` (rules for agents), `PLAN.md` (build order), `docs/` (decisions, data model, design system, Notion migration, progress log)

## Local development

Requirements: Node ≥ 22.23.4 (`nvm use`), Java 21+ for the Firestore emulator (`brew install openjdk@21`).

```bash
npm install
cp .env.example .env          # fill in the values below; keep USE_FIREBASE_EMULATORS=true
npm run emulators             # terminal 1: Auth + Firestore emulators (UI on http://localhost:4000)
npm run dev                   # terminal 2: http://localhost:4321
```

The emulators keep their data in `.emulator-data/` between runs. Create a local account with `create-user.ts` (below), then log in at `/login`. Locally nothing touches production, except image uploads, which go to the separate **dev** Blob store.

## Environment variables

| Variable | Where | Value |
|---|---|---|
| `PUBLIC_FIREBASE_API_KEY`, `PUBLIC_FIREBASE_AUTH_DOMAIN`, `PUBLIC_FIREBASE_PROJECT_ID`, `PUBLIC_FIREBASE_APP_ID` | `.env` + Vercel | Firebase console → Project settings → Your apps → Web. Public by design. |
| `USE_FIREBASE_EMULATORS` | `.env` only | `true` locally. Leave unset on Vercel (defaults to `false`). |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | Vercel (Sensitive) | `base64 -i key.json` of a key from Firebase console → Project settings → Service accounts. Not needed locally with emulators. |
| `BLOB_READ_WRITE_TOKEN` | `.env` (dev store) + Vercel (prod store) | Vercel → Storage → the Blob store. Vercel sets the prod one itself because the store is connected to the project. |
| `SITE_NOINDEX` | optional | Default `true`: search engines don't index the site. Set `false` on Vercel to allow indexing. |
| `SESSION_COOKIE_NAME` | optional | Default `session`. |

Never commit `.env`, service account JSON files or tokens. `.gitignore` already covers them.

## Running scripts against production

Scripts in `scripts/` use the Admin SDK and print `Target: EMULATOR` or `Target: PRODUCTION` before doing anything. With `--env-file=.env` they use the emulator. For production, run them **without** `--env-file`, in a normal Terminal:

```bash
export FIREBASE_SERVICE_ACCOUNT_BASE64="$(base64 -i ~/Downloads/<key>.json)"
npx tsx scripts/<script>.ts …
# afterwards: delete the key file and close the Terminal window
```

## Adding a team member

Accounts are never created through the website. One script creates the Firebase Auth account, sets the `editor` role and writes the public profile (`users/{uid}`, no email).

```bash
npx tsx scripts/create-user.ts \
  --email luna@example.com --name Luna --full-name "Luna Ben Elfkih" --thesis-role UX
```

- A strong password is generated and shown **once**. Share it privately; the person can change it via "Forgot password?" on the login page. Use `--prompt-password` to type one instead (hidden input).
- Re-running is safe: an existing account is updated and keeps its password unless you pass `--reset-password`.
- `--color` picks the avatar colour (`ian`, `luna`, `indi`). A new person also needs an entry in `src/config/team.ts` (footer, order, colour) and, for a new colour, a `--person-<name>` token in `src/styles/tokens.css` (light and dark block).
- `npx tsx scripts/seed-team.ts` re-applies `src/config/team.ts` (roles, colours, initials, order) to existing profiles.
- To remove someone, disable their account in Firebase console → Authentication. Their posts and time entries stay.

## Team photos

Photos are not files in the repo. Each person logs in, opens **Profile** (account menu → Profile) and uploads a photo. It goes to Vercel Blob under `avatars/{uid}/` and appears on the homepage and next to their posts. Without a photo, the initials avatar in the person's colour is shown.

## Categories

The three categories (UX, Design, Development) are fixed on purpose. Free-form labels are **tags**, which editors create inline in the post form. To add a category anyway, change all four places in one commit:

1. `src/config/categories.ts`: add `{ id, label }`.
2. `src/styles/tokens.css`: add `--cat-<id>` and `--cat-<id>-tint`, in the light **and** dark blocks (check AA contrast).
3. `firestore.rules`: add the id to `isCategory()`, then `npm run test:rules` and deploy the rules.
4. `scripts/lib/notion.ts`: only if Notion topics should map to it.

## Deploying

- **App:** every push to `main` deploys to production on Vercel. Other branches get preview URLs. Check the build and runtime logs in the Vercel dashboard (project `bachelor-blog-architect-at-work`).
- **Firestore rules and indexes:** these are not deployed with the app.

  ```bash
  npx firebase login                                        # once per machine
  npx firebase deploy --only firestore --project architect-at-work
  ```

  New indexes take a few minutes to build. Until then, the pages that need them return 500. The emulator does **not** enforce indexes, so any new query with `where` + `orderBy` on different fields needs an entry in `firestore.indexes.json` (see `docs/data-model.md`).
- Before pushing: `npm run check && npm run lint && npm test`.

## Backups

`gcloud firestore export` needs the paid Blaze plan, so on Spark use the backup script. It only reads:

```bash
npx tsx scripts/backup.ts          # production (service account exported, see above)
```

It writes `backups/<date>/<collection>.json` for every collection (gitignored). Keep the files somewhere private: they contain all posts, drafts included. Images are in Vercel Blob and are not part of the backup. Restoring is a manual Admin SDK write of those JSON files.

## Re-running the Notion migration

The migration reads the saved snapshot in `migration/notion-snapshot/`, not Notion itself. The mapping and the final report are in `docs/notion-migration.md`.

```bash
npx tsx --env-file=.env scripts/migrate-notion.ts --dry-run       # emulator, writes nothing
export BLOB_READ_WRITE_TOKEN="<prod Blob token>"                  # production: images go to the prod store
npx tsx scripts/migrate-notion.ts --dry-run                       # production, writes nothing
npx tsx scripts/migrate-notion.ts --confirm-production            # production, for real
```

- It is idempotent: document IDs are `notion-<pageId>`, so re-running updates instead of duplicating.
- Docs that were edited on the platform after the import are skipped. `--force` overwrites them with the Notion version.
- Refreshing the snapshot from Notion is a read-only job for an agent with the Notion MCP tools (AGENTS.md §9). The image originals in `migration/notion-snapshot/files/` are gitignored.
- The report is written to `migration/out/report-<mode>.json`.

## Tests

```bash
npm test              # unit tests (Vitest)
npm run test:rules    # Firestore rules against the emulator
npm run test:e2e      # browser tests (Playwright); starts fresh emulators itself
npm run test:e2e:dev  # same, against emulators you already have running
npm run smoke         # emulator write + read via the Admin SDK
```
