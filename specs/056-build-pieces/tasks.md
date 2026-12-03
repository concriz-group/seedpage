# Tasks: Build from precompiled pieces

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md)

**Tests**: required (constitution IV, test-first): every implementation task is preceded by a
failing test. Gate after each phase: `npm run test:coverage` green; `npm run lighthouse` when the
published markup changes (Phase 3).

**Order**: the spec's priorities, adjusted to dependencies: the header must be page-independent
(US2) before it can be one piece (US1). US4 does not depend on the others and can ship first.

## Phase 1: Setup (measurement)

**Purpose**: numbers before any change (FR-012, spec US5 baseline).

- [X] T001 Write a site generator for N pages (default 3000) with a header fragment holding a menu and a language switcher, a footer, two languages, a news folder with a list-pages page, and pages nested two levels, returned as files for the files store and as a `FakeDrive` fixture, in scripts/bench-site.js
- [X] T002 Add a read limiter to the fake Drive used by the benchmark (default 300 reads per minute, `--reads-per-minute` to change it) counting every Doc and Sheet read, in scripts/bench-site.js
- [X] T003 Write scripts/build-bench.js: builds the generated site on a folder and on the slowed fake Drive, then times four builds (full, header text changed, one page's text changed, one news page added) and prints time, pages rendered, pieces rendered (0 until Phase 5) and Docs read per build; `--pages N`
- [X] T004 Add `"bench:build": "node scripts/build-bench.js"` to package.json scripts
- [X] T005 Run `npm run bench:build` (3000 pages) and record the baseline in the table of specs/056-build-pieces/quickstart.md

---

## Phase 2: Foundational (the guarantee)

**Purpose**: the comparison that every later phase must keep green (FR-004, SC-006).

- [X] T006 Write a helper that builds a site from scratch and through a sequence of incremental builds (change a fragment's text, change a page's text, add a page, remove a page, change a page's settings), returning the output files after each step for both, in fixtures/build-sequence.js
- [X] T007 (2026-12-02: every starter as a folder site through the files store; the Drive demo fixture not yet; it found sitemap.xml and llms.txt written only by full builds, fixed) Write src/build-equivalence.test.js: for the demo site (fixtures/site-fake.js) and every starter (starters/*), after each step of the sequence every output file of the incremental build equals the from-scratch build byte for byte, and no file is missing or extra (passes today; guards Phases 3 to 7)

**Checkpoint**: comparison test green on main's behaviour.

---

## Phase 3: User Story 2 - The header is the same on every page (Priority: P1)

**Goal**: the menu and the language switcher render the same HTML on every page of a language.

**Independent Test**: the header's HTML is identical on all pages of a language of a two-language
starter; in a browser the current page is marked and the switcher reaches the translation; with
scripts off the menu has no mark and the switcher reaches the homes.

### Tests

- [X] T008 [P] [US2] Test that `nav` renders no `aria-current` whatever `path` is, in src/components/nav.test.js (create if missing)
- [X] T009 [P] [US2] Test nav.client.js marks `aria-current="page"` on the links whose resolved pathname equals `location.pathname` (also with `index.html` and under a base path such as `/senda-site/en/`), and nothing when none matches, in src/components/nav.client.test.js
- [X] T010 [P] [US2] Test `language-switcher` links each other language to its home (`prefix`) and keeps the current one as `<span aria-current="true">`, in src/components/language-switcher.test.js
- [X] T011 [P] [US2] Test language-switcher.client.js replaces each link's href with `JSON.parse(document.documentElement.dataset.translations)[tag]` when present and leaves the home otherwise, in src/components/language-switcher.client.test.js
- [X] T012 [P] [US2] (done as one `data-translation-<tag>` attribute per language, so the base path rewrite reaches each path) Test that a multilingual page's `<html>` carries `data-translations` with every translated version (`{ "pt-BR": "/pt/sobre/" }`, escaped as an attribute) and a one-language page none, in src/render.test.js
- [X] T013 [P] [US2] (2026-12-03: only a template's fragment, named by its place, gets its own counter; the page's content keeps plain ids, and a fragment placed in the content counts with it) Test that ids made by `nextId` carry the piece's name (`header-nav-1`; page content `content-tabs-1`), in src/render-nodes.test.js
- [X] T014 [US2] Test in src/pipeline.test.js that on the demo site in two languages the rendered header (the `fragment-header` element) is identical on every page of a language

### Implementation

- [X] T015 [US2] Remove the three `aria-current` conditions from src/components/nav/nav.liquid
- [X] T016 [US2] Mark the current link in src/components/nav.client.js (compare `a.pathname` with `location.pathname`, `index.html` stripped)
- [X] T017 [US2] Make `resolveLanguageSwitcher` give every non-current language its `prefix` as href in src/resolve-components.js, and add src/components/language-switcher.client.js registered as `client` in src/components/language-switcher.js
- [X] T018 [US2] Add `data-translations` to `<html>` in src/render.js from the page's alternates (pipeline passes `languages.alternates(page)` paths)
- [X] T019 [US2] (2026-12-03, as in T013) Give `counter` a prefix and start one per fragment (its structure name) and one for the page's own content in src/render-blocks.js and src/render-nodes.js
- [X] T020 [US2] Update every test that asserted the old nav `aria-current`, switcher hrefs or ids (src/*.test.js, src/components/*.test.js) to the new markup
- [X] T021 [US2] (2026-12-02: 40 pages at 100; checked in Chrome on the built restaurant starter, with and without scripts) Run `npm run lighthouse` on every starter (all 100) and check in a browser with `npm run author:demo -- --starter restaurant`: current page marked, switcher reaches the translation, scripts off as in the Independent Test

**Checkpoint**: US2 shippable alone (published markup change; comparison test green).

---

## Phase 4: User Story 4 - Builds read only changed content (Priority: P2)

**Goal**: builds read again only Docs and Sheets Google shows changed (FR-009, SC-005).

**Independent Test**: build twice unchanged: the second reads no Doc; edit one: only it is read.

- [X] T022 [P] [US4] Test in src/serve.test.js that the service's builds go through the cached drive kept in `<workspace>/drive-cache/<site>` (the same store the author interface uses): a second build with no change reads no Doc
- [X] T023 [P] [US4] Test in src/build-site.test.js that `--cache <dir>` makes a second build read no Doc, and a Doc whose `modifiedTime` changed is read again
- [X] T024 [P] [US4] Test in src/cached-drive.test.js that a damaged entry in the store is read again from the drive instead of failing (FR-011)
- [X] T025 [US4] Build through `createCachedDrive` with the author interface's store in `storeOf` for Drive sites in src/serve.js
- [X] T026 [US4] Add `--cache <dir>` to src/build-site.js (build-all.js left as is: its CI builds start without a cache)
- [X] T027 [US4] Ignore unreadable entries in src/cached-drive.js
- [X] T028 [US4] Run `npm run bench:build` and record the numbers after kept Docs in specs/056-build-pieces/quickstart.md

**Checkpoint**: US4 shippable alone.

---

## Phase 5: User Story 1 - A header change rebuilds in seconds (Priority: P1)

**Goal**: fragments render once per language and pages are joined from pieces (FR-002, FR-003, SC-001, SC-002).

**Independent Test**: on the generated site, change the header: the header renders once per
language, no page Doc is read, every page equals a from-scratch build.

2026-12-03 status: profiling the header change first found a quadratic lookup in list
resolution (half the time); fixed. The pieces kept within a build (T031, T036, T039, T043 to
T045) are done. Keeping page content between builds (T029, T030, T032 to T035, T037, T038,
T040 to T042) is postponed: at 3000 pages it would save about 2 of the remaining 3 seconds,
and needs each page's dependencies split between its content and its header and footer (the
table of contents also anchors the footer's headings), a change with real risk of stale pages.

### Tests

- [ ] T029 [P] [US1] Test the memory and file piece stores (`put(html) -> hash`, `get(hash)`, `keep(hashes)` deletes the rest; a missing or damaged file reads as absent) in src/piece-store.test.js
- [ ] T030 [P] [US1] Test `fragmentKey` (changes with the fragment's stamp, its settings' stamp, the language, the resolved summary items it shows; equal otherwise) and `joinPage` (indents pieces into the shell, then runs `prioritizeFirstImage` and `outlineHeadings` over the joined body) in src/pieces.test.js
- [X] T031 [P] [US1] (2026-12-03: only `share` reads the page in its markup; the others' dependence on the page shows in their resolved block, which is the piece's key, see T039) Test that components whose output depends on the page declare `pageBound: true` (breadcrumb, share, toc, and list-pages, teaser, carousel when relative to the current page) in src/components/namespace.test.js
- [ ] T032 [P] [US1] Test `cache.js` state version 2 (`pages`, `fragments`, `search`, `blocks`; a version 1 state plans a full build) in src/cache.test.js
- [ ] T033 [US1] Test in src/pipeline-cache.test.js: after a header fragment change only the header piece is rendered (once per language), every page is joined again, no page Doc is read, and pages that do not show that fragment are not written
- [ ] T034 [US1] Test in src/pipeline-cache.test.js that an edit to one page that is not a full build rewrites the search index and, for a new component type, the stylesheet (the bug found in research)

### Implementation

- [ ] T035 [P] [US1] Write src/piece-store.js (content-addressed `<state dir>/pieces/<hash>.html`; memory store for tests) and inject it from src/build-runner.js and src/build-site.js
- [X] T036 [P] [US1] (2026-12-03: `share` only, as found by T031) Add `pageBound` to the registry entries of breadcrumb, share, toc, list-pages, teaser and carousel in src/components/*.js
- [ ] T037 [US1] Move the shell of src/render.js into src/page-shell.js (html with lang and data-translations, head, assets, body class) and render the body from given pieces
- [ ] T038 [US1] Write src/pieces.js: `fragmentKey`, `contentKey`, `joinPage({ shell, template, fragments, content })` with indentation and the two whole-body passes
- [X] T039 [US1] (2026-12-03, within a build: a template's fragment is resolved with each page as before, and rendered once per language, kept by the hash of its resolved content in `ctx.pieces`, render-nodes.js; exact by construction) Resolve each fragment once per language per build in src/build-page.js unless it holds a `pageBound` component, and render it as a piece at depth 0
- [ ] T040 [US1] In src/pipeline.js: for each page, reuse its content pieces when its record's `inputs` are unchanged (no Doc read), render new fragment pieces by key, join, and write the page only when the joined HTML's pieces changed; keep per-page search entries and block types and rewrite the search index and stylesheet whenever one changed
- [ ] T041 [US1] Extend `planBuild` and the state in src/cache.js to version 2 with `pages`, `fragments`, `search`, `blocks` as in data-model.md ("A page's content is rendered again when any `inputs` stamp changed, or when a summary block in it resolves to different items"; "Global changes ... clear `pages` and `fragments`")
- [ ] T042 [US1] After each build keep only referenced pieces (`keep`) in src/pipeline.js
- [X] T043 [US1] (2026-12-03: `report.pieces`, `editor.report.pieces`, the CLI's report) Report pieces rendered and pages joined in the build report and the CLI line (`cli.build.pieces` in locales/en.json, locales/pt-BR.json, locales/es.json)
- [X] T044 [US1] (2026-12-03: annotated renders get no piece map) Keep the author interface's renders (`annotate`, `only`, template and fragment previews) on the direct path, without the piece store, in src/pipeline.js
- [X] T045 [US1] (2026-12-03) Run `npm run bench:build` and record the numbers after pieces in specs/056-build-pieces/quickstart.md

**Checkpoint**: US1 shippable; comparison test green over demo and starters.

---

## Phase 6: User Story 3 - A changed or new page rebuilds what shows it (Priority: P2)

**Goal**: a page added, removed or moved re-renders only pieces that show the page list (FR-008, SC-003, SC-004).

**Independent Test**: on the generated site add a news page outside any menu: fewer than 10 pages
written besides it; add one under the menu: the header renders once per language and no page
content renders again.

- [X] T046 [P] [US3] (2026-12-03) Test in src/cache.test.js that a new page address no longer forces a full build (`site-pages` is not an external)
- [X] T047 [US3] (2026-12-03, in src/build-equivalence.test.js on the blog starter, with page moved, translation added and page added in a folder joining the sequence; the menu case renders every page again, content pieces being postponed) Test in src/pipeline-cache.test.js: a news page added outside the menu rewrites the news list page, the sitemap and the search index and no other page; a page added under the menu's root renders the header once per language and joins every page without rendering any page content again
- [X] T048 [US3] (2026-12-03, done as watches: each page records the addresses its menus, lists, links, translations and levels above show, `a:`, `p:`, `f:`, `l:`; cache.js rebuilds the pages watching an address added, moved or removed; a state without watches rebuilds everything once) Remove `site-pages` from the externals in src/pipeline.js and re-resolve summary blocks of fragments and page contents from kept summaries, rendering again only those whose resolved items' hash changed (`shown` in the page record)
- [X] T049 [US3] (2026-12-03: sitemap, search index and llms.txt already followed every page change; the default 404.html and each model's JSON now too) Rewrite the sitemap, search index and root redirect whenever a page was added, removed, moved or changed, from kept per-page entries, in src/pipeline.js
- [X] T050 [US3] (2026-12-03) Run `npm run bench:build` and record the new-page numbers in specs/056-build-pieces/quickstart.md

---

## Phase 7: User Story 5 - Numbers before and after (Priority: P3)

- [X] T051 [US5] (2026-12-03, quickstart.md: all met but SC-004 on the bench, whose posts all carry related lists) Compare the final numbers in specs/056-build-pieces/quickstart.md with SC-001 to SC-004; where a target is missed, record the measured cause beside it

---

## Phase 8: Polish

- [X] T052 [P] (2026-12-03: delivery.md "Incremental builds", README module table with cache.js and cached-drive.js; piece-store and page-shell were not made) Document pieces, kept Docs and the client-side current-page mark in docs/design/delivery.md and README.md (module table: pieces, piece-store, page-shell)
- [X] T053 [P] (2026-12-03: components.md 4b, with `pageBound`) Mention the menu and switcher scripts for theme authors in docs/design/components.md
- [ ] T054 (2026-12-03: browser checks done in Phase 3, Chrome on the restaurant starter; the real Drive site with a header change published is left for the owner, it needs their Google sign-in; spec status set to Implemented, content pieces postponed) Run quickstart.md's browser checks and a real Drive site in SeedPage (header change published; report shows pieces); set the spec's status to Implemented

## Dependencies

- Phase 1 before everything (baseline). Phase 2 before Phases 3, 5, 6.
- US2 (Phase 3) before US1 (Phase 5). US4 (Phase 4) independent; can ship first after Phase 1.
- US3 (Phase 6) after US1. US5 (Phase 7) last.

## Parallel examples

- Phase 3 tests T008 to T013 touch different files: write them together.
- Phase 4 tests T022 to T024 together; T025 to T027 together.
- Phase 5: T029 to T032 together, then T035 and T036 together.

## Implementation strategy

Ship in this order, each merged on its own with the gate green: Phase 1+2 (measure, guarantee),
Phase 4 (kept Docs: the largest gain on Drive), Phase 3 (markup, with Lighthouse), Phase 5
(pieces), Phase 6 (page list). MVP for the owner's case: Phases 1 to 5.
