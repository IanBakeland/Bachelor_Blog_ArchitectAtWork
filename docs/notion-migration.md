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

_To be proposed in step 6.2._

## Report
