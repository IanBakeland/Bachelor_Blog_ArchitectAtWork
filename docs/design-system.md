# Design system — "Thesis Blog"

Modern, calm, architectural: neutral surfaces, one vermilion accent (Le Corbusier palette, a nod to Architect at Work), soft rounded shapes, and a quiet "data web" motif. Never busy. Redesigned 2026-11-04 (was "thesis lab notebook").
Live reference: `/dev/ui` (style guide). Screenshots: `docs/screenshots/style-guide{,-dark}-{1440,390}.png`.

## Tokens

All values live in `src/styles/tokens.css`, in two layers:
- **Primitives** `--p-*`: raw values (paper, ink, rules).
- **Semantic** (`--color-*`, `--cat-*`, `--status-*`, `--person-*`, `--tag-*`, `--font-*`, `--step-*`, `--space-*`, `--radius-*`, `--dur*`): what components use. A dark theme later only overrides this layer.

### Themes

- **Light** is the default design. **Dark** overrides only the semantic tokens in `:root[data-theme='dark']`.
- `BaseLayout` sets `data-theme` before first paint: the saved choice (`localStorage.theme`), else the system setting. Without JavaScript the page stays light.
- `ThemeToggle` (header) switches and saves the choice. Until a visitor clicks it, the page follows system changes live.
- Components must use semantic tokens (`--color-*`, `--cat-*`, …), never `--p-*` primitives, or they won't switch.

### Type

| Role | Font | Use |
|---|---|---|
| Headings & UI & body | Geist (variable), weight 600 for headings, `letter-spacing: -0.02em` | Everything |
| Metadata | Geist Mono (variable) | Dates, durations, reading time, eyebrows (uppercase + tracking), category labels |
| Accent | Instrument Serif italic | One word only: "Blog" in the hero (`.accent-word`) |

Self-hosted via `@fontsource` (no layout shift from third-party loads). Scale 12 / 14 / 16 / 18 / 24 / 32 / 48 / 72 with `clamp()` between 390px and 1440px: `--step--2` … `--step-6`. Article body `--text-prose` 17–18px, line-height 1.7; reading column `--reading-max: 68ch`.

### Colour

| Group | Tokens | Notes |
|---|---|---|
| Neutrals | `--color-bg` `#fafafa` / `#0b0b0e`, `--color-surface` `#fff` / `#141418`, `--color-sunken` `#f2f2f4` / `#1c1c22`, `--color-text`, `-muted`, `-faint`, `--color-rule` (8% ink) | Faint text is for non-text only (≥3:1). `--color-glass` = translucent surface for the floating navbar |
| Accent | `--accent` `#d9362b` / `#ff5a4a`, `--accent-text` `#c42f25` (AA as text on every surface), `--accent-ink` (text on accent), `--accent-soft` (8–12% tint via `color-mix`), `--accent-2` ultramarine | Only for links, active nav, focus rings, small details and the hero web. `--accent-2` only in the hero and charts |
| Categories | `--cat-ux` teal, `--cat-design` vermilion, `--cat-development` ultramarine, each with `-tint` | Same colour everywhere: chips, chart bars, Kanban labels (they carry meaning, so they stay next to the single accent) |
| Status | `--status-not-started` grey, `--status-in-progress` amber, `--status-done` green, each with `-tint` | Amber text is darkened for AA; `--status-in-progress-mark` is for dots/bars only |
| People | `--person-ian` umber, `--person-luna` plum, `--person-indi` moss | White initials on top; hues chosen away from the category accents |
| Tags | `--tag-{stone,sand,sage,sky,lilac,rose}` + `-ink` | Free tags pick from this palette |

Every text/background pair is checked for WCAG AA (4.5:1) in **both themes** in `tests/unit/contrast.test.ts` (98 checks). Add new pairs there when adding colours.

### Space, shape, motion

- Space: 4px base, `--space-1` (4px) … `--space-9` (96px).
- Radii: `--radius-sm` 8px (inputs, menus), `--radius-md` 14px (code, images, panels), `--radius-lg` 22px (cards), `--radius-full` (buttons, tags, badges, nav, theme toggle). Legacy `--radius-1..3` alias to 6/8/8px.
- Elevation: soft `--shadow-sm/md/lg` in light; in dark, borders + a lighter surface do the work.
- Motion: `--dur-fast` 150ms, `--dur` 220ms, ease-out; both 0 under `prefers-reduced-motion`. Hover: cards lift 2–3px, border turns accent-soft, cover zooms 3%. Buttons and filter toggles press in (scale 0.97/0.96).
- GSAP motion (`src/lib/client/page-motion.ts`, opt in with data attributes): `data-enter` = above-the-fold fade-up on load, staggered (hero, blog head, post head + cover); `data-draw` = SVG path (`pathLength="1"`) that draws itself (hero swash under "Blog"); `data-reveal` = section that fades up once on scroll, with `data-reveal-item` children staggered and `data-reveal-line` growing from the left (the dotted rules). Animate `opacity` + transforms only, never `visibility` (content must stay in the accessibility tree). Under reduced motion nothing runs and nothing is hidden.
- Header: the burger's three SVG lines fold into an X (GSAP timeline that follows the popover's `beforetoggle`), the panel fades/drops in via CSS `@starting-style`, items stagger, page scroll is locked while open. Desktop nav: one pill marks the current page and glides to the hovered/focused link.
- Page transitions: CSS cross-document view transitions (`@view-transition`, base.css): 180 ms cross-fade, `main` rises 0.5rem, header stays put. No client router.
- Small touches: editor bubble/slash menus pop in (`menu-in`), Kanban drag overlay lifts (scale + shadow), time totals count to new values (`AnimatedDuration`), a just-saved time entry glows once.
- Motif: `.dot-grid` (static dot field) in section heads, the blog header and the footer. The animated version is only the hero (`HeroWeb.astro`).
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

## Hero "data web" (`src/components/home/HeroWeb.astro`)

Simplified from the team's WebGL prototype (no Three.js, hand tracking, sound or cards): Canvas 2D on the CPU, one file. Seven material categories (stone, wood, metal, glass, textile, bio-based, surfaces), each a few particle clouds; every cloud links to its two nearest neighbours with a filament. The web folds slowly like fabric (`FOLD*`), a divergence-free swirl adds turbulence (`FLOW*`), and a perspective projection gives depth: near dots are bigger, far dots sink into the page colour, and dots moving towards a light direction are brighter. The cursor stirs the cloud and gathers a swarm that orbits it (hold the mouse to pull it tight); clusters you visit stay a little brighter (`MEMORY_RATE`).

Colours: Les Couleurs Le Corbusier (constants `LC`), mostly neutral (ombre naturelle, noir/blanc ivoire) with `--accent` (vermilion), `--accent-2` (ultramarine) and vert olive as the only colours. Each colour gets `SHADES` steps from `--color-bg` to full strength, rebuilt live when the theme changes.

Performance: 6,000 dots (2,200 below 700px), DPR capped at 2, paused off screen and in hidden tabs, one still frame under reduced motion; 60 fps in Chromium at 1440px. Below 900px the web sits in its own band under the hero buttons (`NARROW_BAND`). All tuning constants are at the top of the script.
