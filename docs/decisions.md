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
