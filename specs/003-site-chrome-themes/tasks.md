---
description: "Task list for site chrome and themes"
---

# Tasks: Site Chrome and Themes

**Input**: Design documents from `specs/003-site-chrome-themes/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Mandatory (constitution IV, test-first). Each test task fails before its
implementation. Each task ends with `npm run test:coverage` passing and one atomic commit
(single-line English message, no trailers). A task that introduces a warning code, visitor
text or CLI message adds it to `locales/en.json` and `locales/pt-BR.json` in the same commit.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Foundational (blocks every story)

- [X] T001 Split src/render.js: move block renderers and their helpers (`cellHtml`,
  `classAttr`, `escapeHtml`, `escapeAttr`, embeds) to src/render-blocks.js, keep `renderPage`,
  `renderRegion`, the search script and `usesSearch` in src/render.js; tests unchanged and
  green (pure refactor)
- [X] T002 [P] Write failing tests in src/parse-doc.test.js for `cellList(cell)`: bulleted
  paragraphs give `{ level, text, links }` with `level` from `bullet.nestingLevel`; plain
  paragraphs are level 0; links carry `href`, `fileId` (Drive links), `text`; empty
  paragraphs are skipped; then implement and export `cellList` in src/parse-doc.js, with
  nested bullets in fixtures/docs-builder.js (`li(text, { level })`)

**Checkpoint**: render split; Doc lists readable as data.

---

## Phase 2: User Story 2 - Accessible site navigation (P1)

**Goal**: the `nav` component.

**Independent Test**: a header with a `nav` block renders a labeled landmark, marks the
current page, and toggles on narrow screens with scripts; works without scripts.

- [X] T003 [US2] Write failing tests in src/components/nav.test.js for `renderNav(block, { t, path })`:
  `<nav class="nav" aria-label>` with `site.nav.label`; `nav__list`, `nav__item`,
  `nav__link`; submenu `nav__sublist` for level 1 under the previous level-0 item; links to
  `path` get `aria-current="page"` (two matches, both marked); toggle `<button
  class="nav__toggle" type="button" aria-expanded="false" aria-controls hidden>` with
  `site.nav.menu`; unique ids per block on a page; texts escaped; items without links →
  `nav_item_not_link`, level ≥ 2 → clamped + `nav_too_deep`; implement src/components/nav.js,
  register `nav` in src/render-blocks.js, add the `site.nav.*` texts and warning texts
- [X] T004 [US2] Write failing tests for `navCss(breakpoint)` in src/components/nav.test.js:
  without a breakpoint, no collapse rules; with one, `@media not all and (min-width: <bp>)`
  hides `.nav--enhanced:not(.nav--open) .nav__list` and shows `.nav__toggle`; the toggle is
  never shown outside that range; implement
- [X] T005 [US2] Create src/components/nav.client.js (removes `hidden` from the toggle, adds
  `nav--enhanced`, toggles `aria-expanded`/`nav--open`, closes on Escape and on link
  activation, returns focus to the toggle on Escape) with tests in
  src/components/nav.client.test.js against a minimal fake DOM (no new dependency)
- [X] T006 [US2] Write failing tests for `collapseBreakpoint({ grid, layouts, theme, config })`:
  explicit theme `navCollapse` wins, then `config.site.nav_collapse`, then the smallest
  breakpoint where a used layout places two regions on one row (via `placeRegions`), then
  the second grid breakpoint, else null; unknown names fall through; implement in
  src/components/nav.js

**Checkpoint**: nav renders and collapses; not yet wired into pages.

---

## Phase 3: User Story 1 - Header and footer on every page (P1) 🎯 MVP

**Goal**: site chrome from `site.config`, templates can override.

**Independent Test**: fake site with `header`/`footer` → every page has both; changing the
header's stamp rebuilds every page.

- [X] T007 [P] [US1] Write failing tests in src/chrome.test.js for `resolveChrome`: name →
  `siteMap.fragments[slug]`; Drive URL → fileId; template `header`/`footer` override, `none`
  disables; the page's own `header`/`footer` region wins; unresolvable value →
  `missing_chrome_fragment` (`slot`, `value`, `source`) once; logo: asset name or Drive link
  → image cell `{ kind: 'image', fileId, alt: site name }`, otherwise `invalid_logo`; and
  `withChrome(tree, chrome)` adding `header`/`footer` regions with one `fragment` block each;
  implement src/chrome.js with warning texts
- [X] T008 [US1] Wire src/pipeline.js: resolve chrome per page (template-aware) before
  `applyTemplate`; chrome warnings reported once per site with the config `fileId`; pass
  `path` to `renderPage` and through to block renderers; logo cell processed by the asset
  pipeline and rendered by src/render.js as `<a class="site-logo" href="/">` first in the
  header region (image with site-name alt, or the name as text; accessible name
  `site.logo.home`); tests in src/pipeline.test.js: every demo page has header and footer,
  links inside them resolved, a template with `header | none`, a template naming another
  footer, a missing fragment warning once, nav `aria-current` on the matching page
- [X] T009 [US1] Test in src/pipeline.test.js that only changing the header fragment's
  `modifiedTime` makes the next incremental build rebuild every page (FR-003); fix if the
  fragment deps miss chrome regions
- [X] T010 [US1] Add header and footer fragments and a logo asset to fixtures/site-fake.js
  (`header` with a `nav` block, `footer` with a `nav` and text) and set them in its
  `site.config`; update expectations that count regions or snapshots

**Checkpoint**: every page has chrome; MVP for navigation.

---

## Phase 4: Foundation for themes - cascade layers (US4)

- [X] T011 [US4] Write failing tests in src/styles.test.js: the stylesheet starts with
  `@layer cms.base, cms.grid, cms.blocks, theme.base, theme.templates, theme.blocks, site;`;
  defaults/BASE/LAYOUT inside `@layer cms.base`, grid CSS inside `@layer cms.grid`, block
  CSS (and `navCss`) inside `@layer cms.blocks`, `themeTokens` inside
  `@layer theme.base { :root {…} }`, site `theme` tab tokens inside `@layer site { :root {…} }`;
  site tokens override theme tokens which override defaults; implement in src/styles.js
  (accept `themeTokens` and `navBreakpoint`)

---

## Phase 5: User Story 5 - Theme files are safe and cache well (P2)

- [X] T012 [P] [US5] Write failing tests in src/theme-manifest.test.js for `resolveTheme(name, load)`
  and `ThemeError` codes: `unknown_theme`, `invalid_manifest` (bad types, name ≠ folder),
  `missing_file`, `file_outside_theme` (`../`), `external_reference` (`http:`, `//`, `/abs`),
  `duplicate_id`, `unknown_block` (against the block registry), `extends_cycle`, defaults
  outside allowed values; `extends` merges tokens, options, defaults, fonts, styles, scripts
  parent-first, same id in child replaces parent entry; templates scope accepts any name;
  implement src/theme-manifest.js
- [X] T013 [P] [US5] Write failing tests in src/theme-output.test.js for `publishTheme`:
  hashed names `<stem>-<hex10>.<ext>` under `/assets/theme/<name>/`; identical bytes → one
  file; integrity `sha256-<base64>` of published bytes; CSS wrapped in `@layer theme.base |
  theme.templates | theme.blocks` by scope; `url()` relative paths rewritten to published
  hashed paths, `data:` kept, external/absolute/escaping → `external_reference` /
  `file_outside_theme`; `@import` → `css_import`; same input → same names (stability);
  `fingerprint` changes when any file changes; `publishFiles(prefix, entries)` reused for CMS
  component scripts; implement src/theme-output.js
- [X] T014 [US5] Create the adapter src/themes.js (`loadTheme(name, dir)` reading
  `theme.json` and referenced files, including files referenced by CSS `url()`), with tests
  in src/themes.test.js using a temporary folder; create themes/base/theme.json (empty
  theme) and a test that `base` resolves without errors
- [X] T015 [US5] Translate `ThemeError` in src/build-site.js and src/build-all.js via
  `cli.theme.<code>` texts in every catalog; test in src/cli.test.js (or a new
  build-site test) that a theme error exits non-zero with the translated message

---

## Phase 6: User Story 3 - A theme changes the whole look (P1)

- [X] T016 [US3] Write failing tests in src/theme-manifest.test.js for
  `validateOptions(theme, rows)`: slugified keys and values; allowed values → body classes
  `theme--<option>-<value>`; defaults applied; unknown option/value →
  `unknown_theme_option` and default kept; implement with warning text
- [X] T017 [US3] Wire src/pipeline.js: `site.theme` (default `base`) loaded once through
  `themes.js` + `resolveTheme`; theme published on full builds (files added to output);
  theme tokens and site tokens to `buildStylesheet`; option classes to `renderPage`; theme
  fingerprint(s) added to `externals` as `theme:<name>`; tests: no theme = today's pages
  (SC-008), `theme | base` identical to none, a fixture theme in a temp `THEMES_DIR`
  changes tokens/classes, unknown theme fails the build, theme change forces a full build

---

## Phase 7: User Story 4 - Pages load only what they use (P2)

- [X] T018 [US4] Write failing tests in src/theme-assets.test.js for
  `selectEntries(theme, { template, blocks, optional })`: global always; templates match;
  blocks intersect (including blocks inside fragments/header/footer); optional by id from
  page or template metadata; order = manifest order parent-first; unknown optional id →
  `unknown_theme_entry` (`id`, `kind`); and `headTags`/`bodyEndTags`: stylesheet links after
  `styles.css` with `integrity` and `media`; `<script type="module">` by default, `async`
  when asked, `position` respected; font preloads with `crossorigin` and `type`;
  implement src/theme-assets.js with warning text
- [X] T019 [US4] Wire per-page selection in src/pipeline.js and src/render.js (`head`,
  `bodyEnd`); the nav client script published through `publishFiles('/assets/cms', …)` and
  loaded only on pages using `nav`; `metadata` `styles`/`scripts` parsed as comma lists from
  page and template; tests: a page without the template/block/optional loads only global
  files (SC-005), a page with all loads all in order; every theme reference has integrity
  and no host other than the site (SC-007)

**Checkpoint**: the theme system is complete.

---

## Phase 8: User Story 6 - Senda looks like its reference (P3)

- [X] T020 [US6] Add fonts: `npm pack @fontsource/source-sans-3 @fontsource/asar` in the
  scratchpad, copy the latin woff2 files (Source Sans 3 400/600/700, Asar 400) and `OFL.txt`
  to themes/senda/fonts/; no dependency added to package.json
- [X] T021 [US6] Create themes/senda/theme.json and CSS per docs/design/sample-site.md
  (tokens, `@font-face`, typography, buttons, section titles with underline, header with
  utility bar and sticky shadow, footer, nav styles, social icons as CSS masks from
  themes/senda/images/*.svg, block styles for cards, cta, accordion, table, hero,
  list-pages); a test in src/themes.test.js that `senda` loads, validates and publishes
  without errors
- [X] T022 [US6] Add to the Senda Drive folder (via the Drive connector): fragments `header`
  (nav: Magazine, Adventures, FAQs, About us) and `footer` (nav, social links, fine print), a
  logo image in `assets`, and `site.config` rows `header`, `footer`, `logo`, `theme | senda`;
  real build of the Senda folder and browser check at 375, 900 and 1400px (SC-009); record
  deviations in docs/design/sample-site.md

---

## Phase 9: Polish

- [X] T023 [P] Update docs/design/themes.md (status: implemented steps 1–3, decisions from
  research.md), docs/design/components.md (`nav` done), README.md module table and a "Themes
  and site chrome" section, CLAUDE.md module list
- [X] T024 Run specs/003-site-chrome-themes/quickstart.md end to end; raise the coverage
  threshold to the new floor if higher

## Dependencies

Phase 1 → US2 (nav) → US1 (chrome uses nav) → layers → US5 → US3 → US4 → US6 → polish.
T007 [P] can start in parallel with Phase 2. T012 and T013 are parallel (different files).

## Implementation Strategy

MVP = Phases 1–3: every page gets header, footer, logo and an accessible menu with the
`base` look. Themes (Phases 4–7) then make the look replaceable. Senda (Phase 8) proves it
on a real design.
