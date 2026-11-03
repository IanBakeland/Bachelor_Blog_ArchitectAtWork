# Bachelor's Thesis Progress Platform

Collaborative progress platform (blog, planning, time tracking) for the Howest / DEVINE thesis team: Ian, Luna and Indi. Reading is public; only the team logs in.

Full setup, deploy and handover docs follow in Phase 7. See `AGENTS.md` (rules) and `PLAN.md` (build order).

## Local development

Requirements: Node ≥ 22.23.4 (`nvm use`), Java 21+ (Firestore emulator).

```bash
npm install
cp .env.example .env          # USE_FIREBASE_EMULATORS=true for local work
npm run emulators             # terminal 1: Auth + Firestore emulators (UI on http://localhost:4000)
npm run dev                   # terminal 2: http://localhost:4321
```

Create local accounts in the emulator (see below), then log in at `/login`.

## Adding a new team member

Accounts are never created through the website. One script creates the Firebase Auth account, sets the `editor` role and writes the public profile (`users/{uid}`, no email).

```bash
npx tsx --env-file=.env scripts/create-user.ts \
  --email luna@example.com --name Luna --full-name "Luna Ben Elfkih" --thesis-role UX
```

- The script prints `Target: EMULATOR` or `Target: PRODUCTION` first. Production needs `USE_FIREBASE_EMULATORS=false` and `FIREBASE_SERVICE_ACCOUNT_BASE64` in the environment.
- A strong password is generated and shown **once** in the terminal. Share it privately; the person can change it via "Forgot password?" on the login page. Use `--prompt-password` to type one instead (hidden input).
- Re-running is safe: an existing account is updated, its password stays unless you pass `--reset-password`.
- `--color` picks the avatar colour (`ian`, `luna`, `indi`); default comes from `src/config/team.ts`.

To re-apply the team metadata from `src/config/team.ts` (roles, colours, initials, order) to existing profiles:

```bash
npx tsx --env-file=.env scripts/seed-team.ts
```

## Tests

```bash
npm test             # unit tests (Vitest)
npm run test:e2e     # browser tests (Playwright); starts fresh emulators itself
npm run test:e2e:dev # same, against emulators you already have running
```
