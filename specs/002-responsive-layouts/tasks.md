---
description: "Task list for responsive layouts"
---

# Tasks: Responsive Layouts (Configurable Grid and Breakpoints)

**Input**: Design documents from `specs/002-responsive-layouts/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Mandatory (constitution Principle IV, test-first). Every test task is written
first and must fail before its implementation task. Each task ends with
`npm run test:coverage` passing and one atomic commit (single-line English message, no
trailers). A task that introduces a warning code adds `editor.warning.<code>` to
`locales/en.json` and `locales/pt-BR.json` in the same commit (the catalog test requires it).

**Organization**: grouped by user story; paths are repository-relative.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: user story from spec.md (US1–US5)

---

## Phase 1: Fixes found during research (own commits, before the feature)

- [X] T001 Write a failing test in src/render.test.js: a region renders as
  `<tag class="region region-<name> [styles]">` and never carries the bare region name as a
  class (a `hero` region holding a `hero` block must not match `.hero`); fix `renderRegion`
  in src/render.js and update existing expectations
- [X] T002 Write a failing test in src/pipeline.test.js: a build whose pages use two layouts
  with `n/d` widths emits grid CSS for both in `/styles.css`; change
  `buildStylesheet` in src/styles.js to take `layouts: []` and src/pipeline.js to collect
  every layout used instead of `stylesheetLayout`

**Checkpoint**: demo hero is full width again; every layout has CSS.

---

## Phase 2: Foundational (blocks every story)

- [X] T003 Move `loadConfig`, `sheetToPairs`, `sheetToObjects` from src/pipeline.js to new
  src/site-config.js with their tests moved to src/site-config.test.js (pure refactor, no
  behavior change)
- [X] T004 [P] Write failing tests in src/css-length.test.js for `parseLength(text)`:
  accepts `0`, `768px`, `48rem`, `3em`, `12pt`, `1in`, `2.54cm`, `10mm`, `40Q` (unit
  case-insensitive, text kept as written) with px `0, 768, 768, 48, 16, 96, 96, 37.795…,
  37.795…`; rejects `wide`, `-10px`, `10%`, `50vw`, `20ch`, `10`, empty; then implement
  src/css-length.js
- [X] T005 [P] Write failing tests in src/report.test.js: a warning with
  `fileType: 'sheet'` links to `https://docs.google.com/spreadsheets/d/<id>/edit`, others to
  the Docs URL, and `fileType` is not printed as a field; implement `fileUrl(id, fileType)`
  in src/report.js (add `fileType` to `NOT_FIELDS`)

**Checkpoint**: lengths and Sheet links available for every story.

---

## Phase 3: User Story 1 - A site defines its own breakpoints and grid (P1) 🎯 MVP

**Goal**: presets, `grid`/`breakpoints` tabs, resolved grid compiled into the stylesheet.

**Independent Test**: build the demo with no grid tabs, with `extends = bootstrap-5`, and
with an overridden plus an added breakpoint; `styles.css` switches at the resolved widths.

- [X] T006 [P] [US1] Write failing tests in src/grid.test.js for `gridFromTabs({ grid, breakpoints })`:
  reads `extends`, `columns`, `gutter`, `container` (key | value) and breakpoint rows
  (`name | min-width | container | gutter`); slugifies names; "columns 1–24", otherwise
  `invalid_grid_value` with `source`, `field`, `value`; invalid lengths dropped with the same
  warning; repeated name in one tab → last wins + `duplicate_breakpoint`
- [X] T007 [P] [US1] Write failing tests in src/grid.test.js for `resolveGrid` with injected
  test presets: no site definition → `default`; `extends` chain applied deepest first;
  site values on top; empty values never overwrite; breakpoints merged by name (override
  only non-empty cells, new names added); ordered by px across mixed units; equal px →
  both kept + `unreachable_breakpoint`; unknown preset → `unknown_grid_preset` + default;
  preset cycle → `grid_extends_cycle` naming the chain; depth > 5 cut with the same warning
- [X] T008 [US1] Implement `gridFromTabs` and `resolveGrid` in src/grid.js until T006–T007
  pass; add the warning texts for `invalid_grid_value`, `duplicate_breakpoint`,
  `unreachable_breakpoint`, `unknown_grid_preset`, `grid_extends_cycle`
- [X] T009 [US1] Create presets/grid/default.json (`sm 0`, `md 52rem`, 12 columns, no gutter
  or container), bootstrap-5.json and tailwind-4.json with the values in research.md R4;
  create src/grid-presets.js (`loadPresets`, frozen `PRESETS`) and src/grid-presets.test.js
  enforcing contracts/grid-preset.md rules 1–4 through the src/grid.js validator
- [X] T010 [P] [US1] Write failing tests in src/grid-css.test.js for `gridCss(grid, [])`:
  one `@media (min-width: <as written>)` block per breakpoint above 0, ascending, setting
  `--grid-container`/`--grid-gutter` only where defined; base values fall back to
  `var(--max-width)` / `var(--space-lg)`; `.page-grid` tracks
  `[full-start] … [content-start] repeat(N, …) [content-end] … [full-end]` with N =
  `columns`; regions default to the content tracks and carry half-gutter inline padding
- [X] T011 [US1] Implement src/grid-css.js; make `buildStylesheet({ theme, grid, layouts, blocksUsed })`
  in src/styles.js compose it and drop the hard-coded `52rem` rule from `LAYOUT`
- [X] T012 [US1] Write a failing test in src/render.test.js: body regions (all except
  `header`/`footer`) are always wrapped in `<div class="page-grid">`, with or without a
  sidebar; implement in src/render.js
- [X] T013 [US1] Wire src/pipeline.js: src/site-config.js also returns the `grid` and
  `breakpoints` tabs; `resolveGrid(..., { presets: PRESETS })` once per build; grid passed to
  `buildStylesheet`; grid warnings reported with `scope: 'site'`, the config `fileId` and
  `fileType: 'sheet'`; tests in src/pipeline.test.js for no tabs, `extends = bootstrap-5`,
  and an override plus an added breakpoint (acceptance scenarios 1–6)

**Checkpoint**: US1 complete; grid and breakpoints are data.

---

## Phase 4: User Story 2 - Layouts arrange regions per breakpoint (P1)

**Goal**: `width-<bp>`/`order-<bp>`/`hidden`, legacy `width`, N columns.

**Independent Test**: a layout with `width-sm/md/lg` for three regions yields the declared
spans at each breakpoint; a hidden region is not displayed there.

- [X] T014 [P] [US2] Write failing tests in src/layouts.test.js for
  `parseLayout({ name, rows, grid, fileId })`: existing columns (`region`, `order`, `tag`,
  `required`) unchanged; tag allowlist (`header`, `main`, `section`, `aside`, `footer`,
  `nav`, `div`, default `section`); `width-<bp>` values `1..columns`, `full`, `hidden`,
  `n/d` → `round(n/d × columns)` min 1; legacy `width` maps to the first breakpoint with
  px > 0; `order-<bp>` integers; unknown `<bp>` → `unknown_breakpoint` (`layout`,
  `column`); bad value → `invalid_layout_width` (`layout`, `region`, `value`); `main` +
  `hidden` → `main_region_hidden`; every warning carries `fileId` and `fileType: 'sheet'`
- [X] T015 [P] [US2] Write failing tests in src/layouts.test.js for `placeRegions(layout, grid)`:
  mobile-first inheritance (empty = smaller breakpoint; nothing = content span); packing
  left to right in visual order with a new row when a span does not fit; `full` spans
  full-start/full-end; hidden regions skipped; result per breakpoint as in data-model.md
- [X] T016 [US2] Implement src/layouts.js until T014–T015 pass, with the warning texts for
  `unknown_breakpoint`, `invalid_layout_width`, `main_region_hidden`
- [X] T017 [US2] Write failing tests in src/grid-css.test.js for `gridCss(grid, layouts)`
  placements: per layout and breakpoint, `.layout-<name> .region-<region>` gets
  `grid-column` lines offset from `content-start` (or `full-start / full-end`), `order` when
  declared, `display: none` when hidden and `display: block` at the next visible
  breakpoint; nothing emitted for breakpoints where nothing changes; implement
- [X] T018 [US2] Replace `loadLayout` in src/pipeline.js with src/layouts.js (grid passed
  in); layout warnings reported with the layout's `fileId`; test in src/pipeline.test.js
  that the demo `two-column` (legacy `8/12`, `4/12`) renders hero full, main 8 and sidebar 4
  from `md`, stacked below (SC-001), and a fixture layout with `width-sm/md/lg` and
  `order-sm` in fixtures/site-fake.js produces its placements (acceptance scenarios 1–8)

**Checkpoint**: US1 + US2 deliver the visible responsive layouts.

---

## Phase 5: User Story 3 - Blocks adapt to their region (P2)

**Goal**: container queries instead of viewport media queries inside blocks.

**Independent Test**: the same `hero` in a 3-of-12 region and a full region at the same
viewport shows stacked vs side-by-side.

- [X] T019 [US3] Write failing tests in src/styles.test.js: regions declare
  `container-type: inline-size`; no entry of `BLOCK_STYLES` contains `@media` except
  `prefers-reduced-motion` in `BASE` (FR-019); `hero` uses `@container (min-width: …)`;
  implement in src/styles.js and src/grid-css.js

**Checkpoint**: blocks independent of the screen width.

---

## Phase 6: User Story 5 - Simple sites need no layout or template (P3)

**Goal**: built-in `single-column`, layouts and templates folders optional, one place for a
template's layout.

**Independent Test**: a site with only `site.config` and `/pages/` builds with zero layout
warnings and `layout-single-column`.

- [X] T020 [P] [US5] Write failing tests in src/layouts.test.js for `BUILTIN_LAYOUTS['single-column']`
  (`hero` full, `main` content, required) and in src/discover.test.js that missing
  `layouts` and `templates` folders produce no `missing_folder` warning; implement in
  src/layouts.js and src/discover.js
- [X] T021 [P] [US5] Write failing tests in src/parse-doc.test.js: `parseDoc` returns
  `templateMetadata` (key → scalar) from a `template-metadata` table; implement in
  src/parse-doc.js
- [X] T022 [US5] Write failing tests in src/pipeline.test.js: layout lookup is site layout
  first, then built-in; a page with no resolvable layout uses `single-column`; a
  template's layout comes only from `templateMetadata.layout`; `metadata.layout` in a
  template → `template_layout_in_metadata` (with the template `fileId`) and is ignored; a
  minimal fake site (only `site.config` and pages) builds with zero layout warnings
  (SC-006); implement in src/pipeline.js with the warning text, and move the layout of
  `TPL_PAGE` in fixtures/site-fake.js into `template-metadata`

**Checkpoint**: personal-blog sites need only config and pages.

---

## Phase 7: User Story 4 - Several sites share one company grid (P3)

**Goal**: `extends` by Drive link, change detection, unreadable Sheet handled.

**Independent Test**: two fake sites extend one Sheet; changing its `modifiedTime` makes
both plan a full rebuild, and a local override stays.

- [X] T023 [P] [US4] Write a failing test in src/parse-doc.test.js: `fileIdFromUrl`
  accepts `https://docs.google.com/spreadsheets/d/<id>/edit…`; implement (one URL rule)
- [X] T024 [P] [US4] Write failing tests in src/drive-client.test.js for `getFileMeta(fileId)`
  on the fake (`id`, `name`, `mimeType`, `modifiedTime`, no `md5Checksum` for native
  Sheets, throws for unknown ids) and on the Google adapter with a stubbed client
  (`files.get` with `fields: 'id, name, mimeType, modifiedTime, md5Checksum'`,
  `supportsAllDrives: true`); implement in src/drive-client.js
- [X] T025 [US4] Write failing tests in src/grid.test.js: `extends` holding a Drive link is
  resolved through the injected `loadSheet` (tabs → `gridFromTabs`), recursively, with the
  same cycle and depth rules; `sources` lists every Sheet read; a `loadSheet` throw →
  `grid_source_unavailable` (`source`) and the default preset; implement in src/grid.js
  with the warning text
- [X] T026 [US4] Write failing tests in src/cache.test.js: `planBuild(siteMap, prev, { externals })`
  returns `full: true` with reason `grid source changed` when an external stamp differs or
  is new; `nextState(..., { externals })` records the stamps; implement in src/cache.js
- [X] T027 [US4] Wire src/pipeline.js: `loadSheet` = `drive.getSheet`; after resolving the
  grid, read `getFileMeta` for each source and pass `externals` to `planBuild`/`nextState`;
  test in src/pipeline.test.js with two fake sites sharing one grid Sheet (acceptance
  scenarios 1–3)

**Checkpoint**: all user stories complete.

---

## Phase 8: Polish & cross-cutting

- [X] T028 [P] Create docs/design/layouts.md: grid model (full-bleed tracks, packing,
  gutter), presets and resolution order, units, container queries, built-in layout, and the
  future "grid adapter" extension for framework stylesheets/classes marked not implemented
  (FR-026); link it from CLAUDE.md and docs/plano-cms-drive.md is left untouched
- [X] T029 [P] Add to docs/design/environments.md that shared grid Sheets referenced by
  `extends` are references to remap on export/import
- [X] T030 [P] Update README.md: module table (`css-length`, `grid`, `grid-presets`,
  `layouts`, `grid-css`, `site-config`) and a "Layouts and breakpoints" section linking
  docs/design/layouts.md; update the module list in CLAUDE.md
- [X] T031 Run every scenario in specs/002-responsive-layouts/quickstart.md, including the
  demo in a browser at 375px, 900px and 1400px; record any deviation
- [X] T032 Raise the `test:coverage` branch threshold in package.json to the new measured
  floor (ratchet; never lower)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 (needs the resolved grid) → US3, US5, US4 (independent of
  each other; all need US2's `layouts` module) → Polish.
- Within a story: tests before implementation; T008 before T009 (preset validation uses
  the grid validator); T016 before T017–T018.

### Parallel opportunities

- Phase 2: T004 and T005 (different files).
- US1: T006, T007 and T010 (grid.test.js vs grid-css.test.js) before their implementations.
- US2: T014 and T015 (same test file, but independent describe blocks; run sequentially if
  one person).
- After US2: US3 (styles), US5 (layouts/discover/parse-doc/pipeline) and US4 (grid, cache,
  drive-client) touch mostly different files; T022 and T027 both edit src/pipeline.js, so
  they run in sequence.
- Polish: T028–T030.

## Implementation Strategy

1. **MVP** = Phase 1 + Phase 2 + US1 + US2: configurable breakpoints and per-breakpoint
   layouts, with the demo unchanged except the fixed hero width.
2. Then US3 (block adaptation), US5 (minimal sites), US4 (shared grids).
3. Polish and the quickstart run close the feature; open the PR against the branch base
   (`001-i18n-interface-strings` until PR #1 merges, then `main`).
