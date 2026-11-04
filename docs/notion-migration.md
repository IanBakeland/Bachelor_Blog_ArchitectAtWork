# Notion migration

## Inventory

> Read-only inspection on 2026-11-03 with the Notion MCP tools (`fetch`, `query-data-sources` rows mode, `search`, `get-users`). Nothing was written to Notion or Firestore. Raw snapshot follows in Phase 6.

### Structure

Root page **"Bachelorproef Blog: Architect@work"** (`1632636035db83de899e814e03519dd3`), last edited 2026-10-28. Cover image (A@W Stuttgart photo). Content:

1. A table of contents.
2. **Team** section: 3 callouts with avatar + name + role. Ian Bakeland, "Code" (DiceBear avatar URL); Luna Ben Elfkih, "Experience Design" (uploaded PNG); Indi Watté, "Visual Design" (DiceBear avatar URL).
3. **Blog**: inline database, data source `collection://40726360-35db-808d-9347-000b5bca7357`.
4. **Planning**: inline database, data source `collection://40726360-35db-8033-8cde-000b884cf106`.

A workspace search scoped to the root found no other child pages or databases.

### Blog database (5 rows)

| Property | Type | Values / notes |
|---|---|---|
| Name | title | |
| Author | person | All 3 authored posts use the same user `c278097e…` |
| Date | date | All `2026-10-28`, no end dates, no times |
| Topic | multi_select | `General & Planning`, `VD`, `UX`, `CODE` |
| Milestone | select | `Pitch deck` |
| Planning | relation → Planning | Empty in all rows read |
| Planning tasks | text | Free-text task name (1 row: "Set up blog and planning in Notion") |
| AI used | checkbox | 2 of 5 checked |
| AI notes | text | Free text on 2 rows |
| (page cover) | file | 4 of 5 posts have a cover screenshot |

| Post | Author | Topic | Milestone | AI | Body |
|---|---|---|---|---|---|
| Kick-off: briefing ARCHITECT@WORK | — (empty) | General & Planning | Pitch deck | yes | Only an embedded **PDF** (`architectwork.pdf`) |
| Who is involved? Our stakeholder analysis | `c278097e…` | UX | — | no | H1–H3, paragraphs, bold/italic, numbered list, 1 image, 1 **Figma embed** (unsupported block). Title stored with bold markup |
| Archibald's morning at ARCHITECT@WORK | `c278097e…` | UX | — | no | Headings, bullets, 1 image, 1 **Figma embed** |
| Something between concepting and prototyping | `c278097e…` | UX + CODE | Pitch deck | yes | Headings, bullets, bold, 1 **video** (`.mov`) |
| *(untitled "New page")* | — | — | — | no | Blank page |

Sample row (stakeholder analysis): `{ Name: "Who is involved? Our stakeholder analysis", Author: [user c278097e…], Date: 2026-10-28, Topic: [UX], AI used: false }`.

### Planning database (19 rows)

| Property | Type | Values / notes |
|---|---|---|
| Task | title | |
| Status | select | `Not started` (13), `In progress` (5), `Done` (1) |
| Owner | person | Set on 3 rows only; users `973f91d4…` (Ian), `c278097e…`, `105d872b…` |
| Topic | multi_select | `Planning`, `Reflection`, `Expert feedback`, `Client feedback`, `Design`, `Testing`, `Research`, `Ideation`, `Code`. Each row has exactly one |
| Planned | date | Single dates 2026-10-28 → 2026-11-01, no ranges |
| Week | select | Options `Week 1` … `Week 6` (incl. `Week 1.5`); all rows `Week 1` |
| Milestone | select | `Pitch deck` on 17 of 19 |
| Blog post | relation → Blog | Empty in all rows read |
| Deviation | text | Empty in all rows |

Sample row: `{ Task: "Email coach: Setting up weekly meetings", Status: In progress, Owner: [Ian], Topic: [Expert feedback], Planned: 2026-10-28, Week: Week 1, Milestone: Pitch deck }`. Task bodies: 2 sampled, both blank.

### People

`notion-get-users` returns only **Ian Bakeland** (`973f91d4…`) plus the MCP bot. The other two IDs (`c278097e…`, `105d872b…`) resolve to nothing, most likely Luna and Indi as page guests. Which ID is who has to come from the team.

### Media

- 4 post covers, 2 inline images, 1 video (`.mov`), 1 PDF, 2 Figma embeds, 1 root cover, 3 team avatars (2 DiceBear URLs, 1 upload).
- Notion file URLs are signed and expire after minutes, so they must be downloaded during migration.

### Limits of this inspection

- SQL queries on data sources need a Notion Business plan, so relation columns were checked via rows mode and page fetches only (they show as empty).
- Not every task body was opened (2 of 19). Phase 6.1 snapshots all pages.

## Open questions

1. **People mapping:** which Notion user is `c278097e…` (author of 3 posts) and which is `105d872b…`? Proposed: ask the team; until then leave the author unmapped and flag it.
2. **Posts without an author** (Kick-off): set the author by hand, or leave empty and flag? `authorId` is required in our model.
3. **Category is single and required; Topic is multi.** Proposed: `UX`→ux, `VD`→design, `CODE`→development. "Something between…" has UX + CODE: which is primary (other becomes a tag)? "Kick-off" has only `General & Planning`: which category, or should it be a tag plus a chosen category?
4. **Task Topic → category or tag:** proposed `Design`→design, `Code`→development, everything else (`Research`, `Planning`, `Ideation`, …) → tags with the same name. Should `Research`/`Ideation`/`Testing` map to `ux` instead?
5. **Milestone (`Pitch deck`) and Week:** proposed both become tags (`pitch-deck`, `week-1`). Alternative: a `milestone` field on posts and tasks.
6. **AI used / AI notes:** our data model has no field for these. Likely relevant for the thesis (AI disclosure). Proposed: add `aiUsed: boolean` and `aiNotes?: string` to posts in step 1.3.
7. **Deviation (task text, always empty):** proposed to drop it, listed in the report. Or should the platform keep a "deviation" field per task?
8. **Unsupported media:** the platform handles images only. Proposed: the video and the PDF are uploaded to Blob and shown as a download link; Figma embeds become a link (their URL still needs to be resolved in the snapshot). Or should the editor support video/PDF/embed blocks?
9. **Untitled blank post:** proposed to skip it.
10. **Planned date → `dueDate` or `startDate`?** Proposed `dueDate`.
11. **Thesis role labels:** Notion says Code / Experience Design / Visual Design; AGENTS.md says Development / Experience / Visual. Which should the platform show?
12. **Team avatars:** use the Notion avatars as the initial `public/team/` placeholders?

## Mapping

> **Approved by the team on 2026-11-04** (PLAN 6.2), with the changes noted below. Snapshot: `migration/notion-snapshot/` (2026-11-04: 5 blog rows, 19 tasks, all task pages blank; matches the inventory).

### Summary

| Type | In Notion | Migrated (proposed) |
|---|---|---|
| Posts | 5 rows | 3 published + 1 draft (Kick-off) · 1 skipped (blank "New page") |
| Tasks | 19 | 19 |
| Tags | — | 9 new: Pitch deck, Week 1, Research, Planning, Ideation, Reflection, Testing, Client feedback, Expert feedback |
| Images | 4 covers + 2 inline | 6, downloaded and re-uploaded to Vercel Blob (`covers/`, `posts/`) |
| Other files | 1 video (.mov), 1 PDF | PDF uploaded to Blob and linked; video linked to Notion |
| Time entries | none in Notion | 0 (Notion has no time tracking) |

All docs get ID `notion-<pageId>` and `source = { type: 'notion', url, notionId, importedAt }`, so re-running updates instead of duplicating.

### Posts (Blog database → `posts`)

| Notion | Platform field | Rule |
|---|---|---|
| Name | `title` | Notion inline HTML removed (`<b>…</b>`) |
| — | `slug` | `slugify(title)`, unique |
| — | `excerpt` | First sentence of the first paragraph (≤ 300 chars), taken from the post's own text. Empty if none |
| page body | `content` | Notion Markdown → Markdown → TipTap JSON via the 4.1 pipeline (`<b>`→bold, `<i>`→italic, headings, lists, `<p />` dropped). Images → `figure` with the Blob URL |
| page cover | `coverImage` | Uploaded to Blob `covers/`; alt = title |
| Author | `authorId` | Through the people mapping below |
| Date | `publishedAt` | Calendar day → Timestamp 12:00 UTC |
| Topic | `category` + tags | `UX`→ux, `VD`→design, `CODE`→development (exactly one, see open point 3); `General & Planning` → no category |
| Milestone | tag | `Pitch deck` |
| AI used / AI notes | `aiUsed` / `aiNotes` | Notes stripped of `<p>` |
| Planning tasks (text) | task link | Exact title match → that task's `relatedPostId` (Kick-off ↔ "Set up blog and planning in Notion"); text also kept in `notionExtra.planningTasks` |
| Planning (relation) | — | Empty everywhere; nothing to map |
| — | `status` | `published` (Notion had no draft concept), except open point 2 |
| — | `contributorIds` | `[]` (not in Notion) |
| Original Topic values | `notionExtra.topics` | Kept so nothing is lost |

### Tasks (Planning database → `tasks`)

| Notion | Platform field | Rule |
|---|---|---|
| Task | `title` | Markdown escapes removed (`\_` → `_`) |
| Status | `status` | Not started→`not_started`, In progress→`in_progress`, Done→`done` (1:1) |
| Owner | `assigneeIds` | Through the people mapping |
| Topic | `category` or tag | `Design`→design, `Code`→development; all others → tag with the same name |
| Planned | `dueDate` | Single dates only (no ranges in the data) |
| Week | tag | `Week 1` |
| Milestone | tag | `Pitch deck` |
| page body | `description` | `''` (all 19 pages are blank) |
| Blog post (relation) | `relatedPostId` | Empty everywhere (plus the Kick-off title match above) |
| Deviation | — | Empty in all 19 rows → dropped, listed in the report |
| — | `order` | Planned date, then title, per column |
| — | `createdBy` | The editor who runs the migration (audit: who registered it) |

### People

| Notion user | Platform user |
|---|---|
| `973f91d4…` Ian Bakeland (workspace member) | Ian |
| `c278097e…` (author of 3 posts, owner of 1 task) | Luna |
| `105d872b…` (owner of 2 tasks) | Indi |

### Ambiguous or missing data → proposed treatment

1. **Unknown users** `c278097e…` and `105d872b…` are not visible to the connector (page guests). → **Decided:** `c278097e…` = Luna, `105d872b…` = Indi.
2. **Kick-off post** has no author and its only content is the client brief PDF. → Import as **draft** (editors only), author Ian (who set up the Notion blog per its AI note), category UX,  **Changed at approval:** the PDF *is* uploaded to Blob and linked ("Download the briefing (PDF)"); the team confirmed it may be public.
3. **"Something between concepting and prototyping"** has Topic UX + CODE, but a post has exactly one category. → **Development** (the post is about the hand-tracking prototype); both topics stay in `notionExtra.topics`.
4. **Video** (`IMG_0537_2.mov`) in that post: the platform stores images only. → A paragraph "Video: see the original Notion page" with a link; manual follow-up (e.g. a GIF/poster image or an unlisted video link).
5. **Figma embeds** in 2 posts: the connector can't read them ("unknown block"). → A paragraph "Figma embed: see the original Notion page" with the block link; manual follow-up to paste the Figma link.
6. **Blank "New page"** row (no title, no content). → Skipped, listed in the report.
7. **Team avatars** on the Notion root (2 DiceBear URLs, 1 upload for Luna). → Not migrated; members upload photos on `/profile`.
8. **Production run** needs the production Firebase service account and the real accounts (PLAN 7.4). → Run against the emulator now; production run at deploy time, after a second confirmation.

## Report

> Emulator run 2026-11-04 (`migration/out/report-emulator.json`). The production run uses the same script and snapshot at deploy time (PLAN 7.4); its numbers will be added here.

### How to run

```bash
npx tsx --env-file=.env scripts/migrate-notion.ts --dry-run               # preview → migration/out/dry-run/
npx tsx --env-file=.env scripts/migrate-notion.ts                         # emulator
npx tsx --env-file=.env scripts/migrate-notion.ts --confirm-production    # production (service account + prod Blob token)
```

Re-running is safe: IDs are `notion-<pageId>`, Blob paths are fixed, unchanged docs are not rewritten, and docs edited on the platform after import are **skipped** (pass `--force` to overwrite them). Accounts for Ian, Luna and Indi must exist first.

### Migrated

| | Count | Notes |
|---|---|---|
| Posts | 4 of 5 | 3 published (all by Luna), Kick-off as draft (author Ian) |
| Tasks | 19 of 19 | 14 not started, 4 in progress, 1 done; 4 with category Design |
| Tags | 9 | Pitch deck, Week 1, Research, Planning, Ideation, Reflection, Testing, Client feedback, Expert feedback |
| Files | 7 | 4 covers, 2 inline images, 1 PDF (client brief) → Vercel Blob |
| Links | 1 | "Set up blog and planning in Notion" → Kick-off post |
| Second run | 0 creates | all 32 docs `unchanged` (idempotent) |

Spot checks (UI vs Notion): all 4 posts (title, author, date, category, tags, AI disclosure, headings, bold/italic, lists, images) and all 19 tasks on the board (status, assignees, due date, tags). Formatting matched; Notion's bold inside headings was dropped on purpose (headings are already bold).

### Not migrated, and why

| What | Why |
|---|---|
| Blank "New page" blog row | No title, no content |
| Video `IMG_0537_2.mov` | The platform stores images only → link to the Notion page |
| 2 Figma embeds | The Notion connector cannot read them → link to the Notion block |
| Blog "Planning" relation, task "Blog post" relation, task "Deviation" | Empty in every row |
| Root page team avatars | Members upload their own photo on `/profile` |
| Notion page icons / comments | None present |

Kept without a target field (`notionExtra`): original Topic values on posts and tasks, and the Kick-off's "Planning tasks" text.

### Warnings

- Kick-off had no author in Notion → Ian (approved).
- Prototyping post had Topic UX + CODE → Development (approved).
- Each inline image got its nearest heading as alt text ("Stakeholder analysis", "His journey").
- Excerpts are the first sentence of each post; Kick-off has none (no text).

### Manual follow-ups for the team

1. **Luna:** in *Something between concepting and prototyping*, replace the video link (e.g. a GIF/poster image or an unlisted video link).
2. **Luna:** in *Who is involved?* and *Archibald's morning*, replace the "Figma embed" line with the real Figma link, and improve the image alt text.
3. **Ian:** Kick-off is a draft with only the brief PDF: write an intro and publish it, or leave it as a draft.
4. **Everyone:** upload a profile photo on `/profile`.
5. **Notion stays unchanged** (read-only migration). Once production is checked, the team can archive it themselves.
