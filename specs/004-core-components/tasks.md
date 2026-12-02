---
description: "Task list for core components"
---

# Tasks: Core Components

**Input**: Design documents from `specs/004-core-components/`

**Tests**: Mandatory (constitution IV). Each test task fails before its implementation. Each
task ends with `npm run test:coverage` passing and one atomic commit (single-line English
message, no trailers). New warnings and visitor texts go into every catalog in the same
commit.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Foundational - registry and atoms (pure refactors)

- [X] T001 Create src/components/index.js (registry: `COMPONENTS`, `BLOCK_TYPES`, client
  scripts) and src/components/atoms.js (`image`, `heading`, `button`, `rich`, and `cellHtml`
  as a dispatch over atoms) with tests in src/components/atoms.test.js; make
  src/render-blocks.js dispatch through the registry and src/styles.js take CSS from it;
  move `nav` and `site-logo` into the registry; HTML output unchanged
- [X] T002 Move `text`, `hero`, `cards`, `columns`, `cta`, `image`, `gallery`, `table` into
  src/components/<name>.js (render + CSS); existing tests unchanged and green
- [X] T003 Move `video`, `embed`, `accordion`, `search` (with its script moved to
  src/components/search.client.js but still inlined), `list-pages` into modules; delete
  `BLOCK_STYLES` from src/styles.js and the renderer map from src/render-blocks.js
  (dispatch, unknown fallback and `fragment` remain); theme-manifest uses the registry's
  `BLOCK_TYPES`

**Checkpoint**: every block is a component module; output identical.

---

## Phase 2: User Story 5 - one naming convention (P2, done early so new components follow it)

- [X] T004 Write the namespace test in src/components/namespace.test.js: render every
  registered component with a fixture block and assert every class inside the root is
  `name`, `name__*`, `name--*`, a plain variant, an atom class (`button`, `button--*`,
  `title`, `title--*`) or `visually-hidden`; mark the components not yet migrated as
  expected failures through an explicit list that must shrink to empty in T006
- [X] T005 [P] Migrate `hero`, `cards`, `columns`, `accordion`, `table`, `list-pages`
  classes (`hero__media`, `hero__body`, `cards__item`, `cards__body`, `columns__column`,
  `accordion__answer`, `table__scroll`, `list-pages__summary`), add `name--variant`
  classes, update CMS CSS and themes/senda CSS in the same commit
- [X] T006 Migrate `search` (`search__form`, `search__status`, `search__results` and its
  script selectors), `cta`, `image`, `gallery`, `video`, `embed`, `nav` variants; empty the
  expected-failure list; demo and Senda builds checked for no visual regression

---

## Phase 3: User Story 1 - atoms and teaser (P1) 🎯 MVP

- [X] T007 [P] [US1] Write failing tests and implement src/components/title.js (`title
  (2, underline)`: level from the first numeric variant, 1–6, default 2, out-of-range →
  `invalid_title_level`), src/components/button.js (`button (primary)`, `buttons`;
  non-links → `button_without_link`) and src/components/separator.js; warning texts
- [X] T008 [US1] Write failing tests for parsing teaser rows in src/components/teaser.test.js:
  keyed rows (`image`, `pretitle`, `title`, `text`, `link`) and unkeyed cells classified by
  kind; first heading or bold line as title; implement the teaser parse (in
  src/parse-doc.js via a component `parse` hook) and render (`teaser`, `teaser__media`,
  `teaser__body`, `teaser__pretitle`, `teaser__title` h3 or h2 in `hero`, `teaser__text`,
  `teaser__actions`; title linked to the primary action; variants `hero`, `featured`,
  `wide`); empty teaser → `empty_teaser`
- [X] T009 [US1] Write failing tests in src/page-summary.test.js for `summarize(tree, page)`:
  title, description, metadata `image` (asset link → image cell) else first Doc image,
  `published` ISO else `modifiedTime` date; replace `loadTitles` in src/pipeline.js with a
  lazy `loadSummaries()` used by list-pages (titles unchanged)
- [X] T010 [US1] Write failing tests for `resolveTeasers(tree, summaries)` in
  src/resolve-components.test.js: empty image/title/text filled from the linked page's
  summary; own content wins; the linked page added to the page `deps`; broken link keeps
  own content; wire in src/pipeline.js before image resolution so summary images are
  processed

**Checkpoint**: teasers and atoms usable in Docs.

---

## Phase 4: User Story 3 - page lists with images (P1)

- [X] T011 [US3] Write failing tests for list-pages settings in src/components/list-pages.test.js:
  folder row, `sort | path|title|date`, `limit | n`; invalid → `invalid_list_setting`;
  sorting by `date` uses summary dates newest first; implement in
  src/resolve-components.js (move `resolveListPages` there from src/resolve.js)
- [X] T012 [US3] Write failing tests and implement `list-pages (cards)` (image, linked title,
  description per item, through atoms) and `list-pages (teasers)` (each item as teaser
  markup); images flow through the image pipeline; editing a listed page's summary rebuilds
  the lister (existing dependency, test kept)

---

## Phase 5: User Story 2 - carousel and tabs (P1)

- [X] T013 [US2] Write failing tests in src/components/carousel.test.js: rows → slides with
  teaser markup inside `carousel__slide` groups (`aria-roledescription`, "{n} of {total}"
  labels); controls (previous, next, pause, indicators) rendered `hidden`; `autoplay` sets
  `data-autoplay`; single row → `single_item_container`; slides without title →
  `unnamed_item`; unique ids; implement src/components/carousel.js with `site.carousel.*`
  texts and warnings
- [X] T014 [US2] Create src/components/carousel.client.js with fake-DOM tests: reveals
  controls, shows one slide, previous/next/indicators, live region announcements when
  manual, autoplay every 7 s only with `data-autoplay` and not under reduced motion, pause
  on hover/focus and via the pause button (label toggles pause/play)
- [X] T015 [US2] Write failing tests and implement src/components/tabs.js (no-JS markup:
  `tabs__label` headings and `tabs__panel`) and src/components/tabs.client.js (tablist
  built from labels, roving tabindex, Arrow/Home/End, `aria-selected`,
  `aria-controls`/`aria-labelledby`, inactive panels hidden) with fake-DOM tests; untitled
  panel label `site.tabs.untitled`
- [X] T016 [US2] Load carousel and tabs scripts through the registry's `client` field in
  src/cms-assets.js and `pageAssets` (only on pages using them, with integrity); pipeline
  test

---

## Phase 6: User Story 4 - breadcrumb and toc (P2)

- [X] T017 [P] [US4] Write failing tests for `resolveBreadcrumb` and implement
  src/components/breadcrumb.js: trail from `/` through folder index titles to the current
  page (current not linked, `aria-current`), folders without index as text, nothing on `/`,
  index pages added to deps; `site.breadcrumb.label`
- [X] T018 [P] [US4] Write failing tests for `resolveToc` and implement
  src/components/toc.js: h2 (and h3 with `deep`) from the page's own text blocks get unique
  stable ids; toc lists links; no headings → `empty_toc`; pages without toc unchanged;
  `site.toc.label`

---

## Phase 7: User Story 6 - derived components (P3)

- [X] T019 [US6] Write failing tests in src/theme-manifest.test.js for the `components`
  section: valid declaration; unknown base → `unknown_component`; derived base, core name
  collision, invalid default key → `invalid_manifest`; child overrides parent by name;
  block scopes accept derived names; CLI text `cli.theme.unknown_component`
- [X] T020 [US6] Write failing tests for `applyDerived(tree, components)` in
  src/resolve-components.test.js (type → base, variants merged, `derived` and `defaults`
  attached, inside fragments too) and render tests (derived name class on the root,
  teaser `action` default); `collectBlockTypes` includes derived names; wire in
  src/pipeline.js right after parsing

---

## Phase 8: User Story 7 - Senda with photos (P3)

- [X] T021 [US7] Style the new components in themes/senda (teaser variants with the
  overlapping panel, featured grey panel, wide bleed, carousel controls and indicators,
  tabs, breadcrumb, toc, list-pages cards, title underline) and add an `article-teaser`
  derived component as an example
- [X] T022 [US7] Rebuild the Senda Drive content (after confirmation): articles and trips with
  `image` (Picsum), `description`, `published`; home with carousel, teasers, featured
  teaser, recent articles cards (sort date, limit 4), wide teaser, trips cards; breadcrumb
  in `standard` and `article` templates; FAQ with tabs; old Docs to the trash; real build
  with zero warnings and browser check at 375, 900, 1400px; findings in
  docs/design/sample-site.md

---

## Phase 9: Polish

- [X] T023 [P] Update docs/design/components.md statuses, README.md (module table, component
  catalog), CLAUDE.md module list, docs/design/themes.md (derived components)
- [X] T024 Run quickstart.md; raise coverage thresholds if the floor rose

## Dependencies

Phase 1 → Phase 2 → US1 (atoms and teaser) → US3 (lists use summaries and teaser markup)
→ US2 (carousel slides are teasers) → US4 → US6 → US7 → polish. T007, T017 and T018 are
parallel with their neighbors.
