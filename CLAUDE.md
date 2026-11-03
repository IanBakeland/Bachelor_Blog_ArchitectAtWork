# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- **Start every session** by reading `PLAN.md` and `docs/progress-log.md`. Continue at the first unchecked step. Do not restart finished work.
- Use a task list (TaskCreate/TaskUpdate) to track the sub-items of the current PLAN.md step.
- 🛑 checkpoints in PLAN.md: use `AskUserQuestion` with concrete options and a recommended default. Do not continue past a checkpoint without an answer.
- **Notion:** use only the read-only Notion MCP tools (`notion-search`, `notion-fetch`, `notion-query-data-sources`, `notion-query-multiple-data-sources`, `notion-get-users`, `notion-get-file-download-urls`, `notion-download-attachment`, `notion-list-page-backlinks`). Do **not** call any Notion tool that creates, updates, moves, duplicates, deletes or comments.
- Verify UI changes with the pre-installed Playwright/Chromium (`require('playwright')`; do not reinstall it). Take screenshots at 1440×900 and 390×844.
- The Firestore emulator needs **Java 21+** (firebase-tools 15). If `java -version` is missing or older, install a JDK 21 (e.g. `brew install openjdk@21`) before running the emulators.
- Cloud sessions are ephemeral: **commit and push** at the end of every completed step.
- Keep replies short. Put details in `docs/progress-log.md` and `docs/decisions.md`, not only in chat.
