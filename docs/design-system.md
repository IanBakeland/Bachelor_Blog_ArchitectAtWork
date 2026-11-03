# Design system — "thesis lab notebook"

Editorial, calm, precise: a well-typeset research journal on ruled paper. Not a SaaS dashboard.
Live reference: `/dev/ui` (style guide). Screenshots: `docs/screenshots/style-guide{,-dark}-{1440,390}.png`.

## Tokens

All values live in `src/styles/tokens.css`, in two layers:
- **Primitives** `--p-*`: raw values (paper, ink, rules).
- **Semantic** (`--color-*`, `--cat-*`, `--status-*`, `--person-*`, `--tag-*`, `--font-*`, `--step-*`, `--space-*`, `--radius-*`, `--dur*`): what components use. A dark theme later only overrides this layer.

### Themes

- **Light** is the default design. **Dark** ("notebook at night") overrides only the semantic tokens in `:root[data-theme='dark']`.
- `BaseLayout` sets `data-theme` before first paint: the saved choice (`localStorage.theme`), else the system setting. Without JavaScript the page stays light.
- `ThemeToggle` (header) switches and saves the choice. Until a visitor clicks it, the page follows system changes live.
- Components must use semantic tokens (`--color-*`, `--cat-*`, …), never `--p-*` primitives, or they won't switch.

### Type

| Role | Font | Use |
|---|---|---|
| Display | Newsreader (variable, optical sizing) | Headings, hero, post titles, quotes |
| UI & body | IBM Plex Sans (variable) | Everything else |
| Metadata | IBM Plex Mono 400/500 | Dates, durations, counts, eyebrows, category labels |

Self-hosted via `@fontsource`. Modular scale ratio 1.25, fluid between 390px and 1440px: `--step--2` … `--step-6`. Body line-height 1.65; reading column `--reading-max: 68ch`.

### Colour

| Group | Tokens | Notes |
|---|---|---|
| Paper & ink | `--p-paper` `#f6f3ec`, raised, sunken, `--p-ink` `#1b1a17`, muted, faint, rule | Faint ink is for non-text only (3.6:1) |
| Categories | `--cat-ux` teal, `--cat-design` vermilion, `--cat-development` indigo, each with `-tint` | Same accent everywhere: chips, chart bars, Kanban labels |
| Status | `--status-not-started` grey, `--status-in-progress` amber, `--status-done` green, each with `-tint` | Amber text is darkened for AA; `--status-in-progress-mark` is for dots/bars only |
| People | `--person-ian` umber, `--person-luna` plum, `--person-indi` moss | White initials on top; hues chosen away from the category accents |
| Tags | `--tag-{stone,sand,sage,sky,lilac,rose}` + `-ink` | Free tags pick from this palette |

Every text/background pair is checked for WCAG AA (4.5:1) in **both themes** in `tests/unit/contrast.test.ts` (90 checks). Add new pairs there when adding colours.

### Space, shape, motion

- Space: 4px base, `--space-1` (4px) … `--space-9` (96px).
- Radii: 2 / 4 / 6px. 1px hairlines (`--border`) instead of shadows.
- Motion: `--dur-fast` 120ms, `--dur` 180ms; both 0 under `prefers-reduced-motion`.
- Layout: `--content-max` 75rem (~1200px), `--gutter` fluid 16–32px, `.container` helper.

## Components

All UI components are **React** (`src/components/ui/*.tsx`) with a plain CSS file each. Used without a `client:*` directive in an `.astro` page they render to static HTML with **zero JS**; inside an island they're interactive. One implementation, no Astro/React duplicates.

| Component | File | Notes |
|---|---|---|
| Button, IconButton, `buttonClass()` | `Button.tsx` | primary / secondary / ghost / danger; sm / md / lg; `loading` (spinner + aria-busy); `href` renders a link. IconButton requires `label`. Use `buttonClass()` to style a plain `<a>` in `.astro` |
| Icon | `Icon.tsx` | Inline stroke SVGs: plus, x, check, chevronDown, menu, clock, pencil, trash, search, info |
| Field, Input, Textarea, Select, DateInput, Checkbox | `Field.tsx` | `Field` wires label, hint, inline error, `aria-describedby`, `aria-invalid`. Native controls only |
| DurationInput | `DurationInput.tsx` | h + m inputs, value = total minutes (helpers in `src/lib/time/duration.ts`, unit-tested) |
| Combobox | `Combobox.tsx` | Multi-select with type-ahead and **inline create** (`onCreate`). ARIA combobox/listbox, ↑↓ Enter Esc, Backspace removes last chip |
| CategoryBadge, StatusBadge, TagChip | `Badges.tsx` | TagChip gets a remove button with `onRemove` |
| Avatar, AvatarStack | `Avatar.tsx` | Photo or initials on `--person-<color>`; stack shows `+n` |
| Dialog, ConfirmDialog | `Dialog.tsx` | Native `<dialog>` (focus trap, Esc, inert background). Confirm focuses **Cancel** first and shows a spinner while confirming |
| Toaster, `toast()` | `Toast.tsx` | `toast(message, 'success' \| 'error' \| 'info')` from any island (window event). Exactly **one** `<Toaster>`, mounted by AppLayout |
| SegmentedControl | `SegmentedControl.tsx` | View switchers. Link mode (`href`, `aria-current`) for URL state, button mode (`aria-pressed`) for local state |
| EmptyState, Skeleton, Tooltip | `EmptyState.tsx`, `Skeleton.tsx`, `Tooltip.tsx` | Tooltip is CSS-driven and linked with `aria-describedby` |

Passing React content from `.astro`: use a **named slot** (`<Button slot="action" …/>` inside `<EmptyState>`), not a JSX prop. Astro templates aren't React elements.

## Layout

| Piece | File | Notes |
|---|---|---|
| BaseLayout | `src/layouts/BaseLayout.astro` | Head, fonts, global CSS, theme bootstrap, `noindex` |
| AppLayout | `src/layouts/AppLayout.astro` | Skip link, Header, `<main>`, Footer, Toaster. Reads `Astro.locals.user` |
| Header | `src/components/layout/Header.astro` | Sticky. Nav with active state (`aria-current`). Editors: New post, Log time, account menu (Profile, Drafts, Log out). Visitors: Team login. < 900px: menu button. Menus use the native **popover** API, no JS |
| Footer | `src/components/layout/Footer.astro` | Project title, team, Howest · DEVINE, page links, Team login for visitors |
| 403 / 404 | `src/pages/403.astro`, `404.astro` | Shared `StatusPage` body |

## Usage rules

- No raw colours, sizes or spacing in components: use tokens.
- Category and tag must never look alike.
- Mono is for data (dates, durations, counts), not for prose.
- No gradients (except the ruled-line pattern), no glass, no heavy shadows, no emoji UI.
