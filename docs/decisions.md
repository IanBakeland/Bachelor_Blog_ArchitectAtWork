# Architecture decisions

> Format: date — decision — reason — alternatives.

## 2026-11-03 — Prerequisites (PLAN 0.2)

- **Project name:** "Bachelorproef Blog: Architect@work" (user). No logo or brand colour given; the palette is proposed in step 2.1.
- **Firebase:** no project yet. All development runs on the Firebase Emulator Suite. The user creates the project before deploy and provides the public web config; the service account only goes into the host's secret env vars. *(Recommended default; user did not pick an option.)*
- **Hosting:** Vercel with `@astrojs/vercel`, per AGENTS.md §2. Alternative: Firebase Hosting + Functions (needs Blaze, more setup). *(Recommended default; user did not pick an option.)*
- **Editor emails:** provided at deploy (step 7.4). Emulator accounts use placeholder emails. *(Recommended default; user did not pick an option.)*
