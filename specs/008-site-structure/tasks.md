---
description: "Task list for the conf/content site layout and site.config headers"
---

# Tasks: Site Structure in Drive and a Consistent site.config

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/site-folder.md](contracts/site-folder.md)

**Tests**: mandatory (constitution IV).
- Each task writes its failing tests first.
- Each task ends with `npm run test:coverage` green and one atomic commit (single-line
  English message, no trailers).

## Phase 1: Foundational

- [X] T001 fixtures/site-fake.js: a `flatFiles` / `nestedFiles` pair describing the same
  demo site in the flat layout (today's files) and in the new layout (`conf/` with
  `site.config`, `layouts`, `templates`; `content/` with `pages`, `drafts`, `fragments`,
  `assets`), sharing every file ID. `makeDrive({ layout })` picks one; default stays flat
  until T004. No behavior change; existing tests stay green.

## Phase 2: User Story 1 - editors see content, admins see configuration (P1) 🎯 MVP

**Goal**: discovery reads `conf/` + `content/`; the flat layout still builds with a warning.
**Independent test**: the demo site gives the same files in both layouts.

- [X] T002 [US1] src/discover.js: one area table (`site.config`, `layouts`, `templates`,
  `components` → `conf`; `pages`, `drafts`, `fragments`, `assets` → `content`). New layout
  when the site folder has a `conf` or `content` folder (names through `slugify`); items
  are then read from their area, and missing ones raise the existing `missing_folder`,
  `missing_content_folder` and `missing_site_config` warnings. Otherwise the flat walk as
  today plus `flat_site_layout`. Tests in src/discover.test.js for both layouts, drafts in
  `content/`, a missing `content/`, folder names in another case.
- [X] T003 [US1] src/discover.js: in the new layout, items left at the top level (a
  `site.config` Sheet or any area folder) are ignored with `misplaced_item { name, area }`;
  a `site.config` in both places uses `conf/`'s. Add `flat_site_layout` and
  `misplaced_item` texts to every `locales/*.json` (English first). Tests.
- [X] T004 [US1] src/pipeline.test.js: golden test, `build` of the flat and the new layout
  give the same files byte for byte (SC-001), and the second build of a site moved between
  layouts rebuilds no page. Switch the demo default (`makeDrive`, `npm run build:demo`) to
  the new layout; tests that need the flat one ask for it.

## Phase 3: User Story 2 - publishing rights follow the content folder (P1)

**Goal**: Preview/Publish rights come from `content/` sharing in the new layout.
**Independent test**: an editor shared on `content/` only can Publish; a reader cannot.

- [X] T005 [US2] src/discover.js: the site map gets `rightsFolderId` (`content/` folder id
  in the new layout, the site folder id when flat). Tests.
- [X] T006 [US2] src/site-resolver.js: `rightsFolderOf(site)` returns `rightsFolderId` from
  the same cached site map; a failed discovery rejects and is not cached. Tests in
  src/site-resolver.test.js.
- [X] T007 [US2] src/build-service.js: rights are read with `capabilityOf(token, await
  rightsFolderOf(site))` in `request`, `capability` and `history`; a failed lookup refuses
  with `drive_unavailable` and is recorded in the history. src/serve.js creates one site
  resolver and passes it to the HTTP API and the build service. Tests: editor on
  `content/` only → publish allowed; reader on `content/` only → forced publish refused
  and recorded; flat site → site folder checked.

## Phase 4: User Story 3 - every site.config tab reads the same way (P2)

**Goal**: one definition per tab; headers read, missing header or column warned.
**Independent test**: headered and headerless `site` tabs build the same pages; the
headerless one warns once with the row to add.

- [X] T008 [P] [US3] locales/*.json: keyword synonyms `key`, `value`, `line` (pt-BR
  `chave`, `valor`, `linha`) and the texts of `missing_tab_header { tab, header }` and
  `missing_tab_column { tab, column }`. Catalog consistency test stays green.
- [X] T009 [US3] src/config-tabs.js (new): the tab definitions of
  contracts/site-folder.md (`name`, `shape`, `columns`, `required`, `example`) and
  `readTab(name, rows)` → `{ value, warnings }`:
  - settings: skips a first row whose first two cells are `key`/`value` or synonyms (case
    and spaces ignored), else reads every row and warns `missing_tab_header` with
    `header: 'key | value'`; columns after `value` ignored;
  - list: `sheetToObjects` rows; each required column missing from the header (canonical
    or synonym, through src/config-keywords.js) warns `missing_tab_column`;
  - `robots`: header `line` skipped; without it every row is a line and
    `missing_tab_header` with `header: 'line'`.
  Tests in src/config-tabs.test.js for every shape, synonyms and the reserved `key`.
- [X] T010 [US3] src/site-config.js reads every tab through `readTab` and returns
  `warnings`; src/grid.js `gridFromTabs` reads `grid` and `breakpoints` through
  `readTab` too, so shared grid Sheets get the same header rule; src/pipeline.js adds the config warnings to the site warnings with
  the `site.config` file link. Tests: headerless `site` tab builds the same pages with one
  warning; a missing tab raises nothing.
- [X] T011 [US3] fixtures/site-fake.js: every `site.config` tab of the demo site starts with
  its header (`redirects` keeps `de | para`); `npm run build:demo` shows no tab warning.

## Phase 5: User Story 4 - a ready-made site.config (P2)

**Goal**: a generated template with every tab, header and example row.
**Independent test**: reading the template's tabs through `readTab` gives no warning.

- [X] T012 [P] [US4] src/xlsx.js (new, pure): `workbook([{ name, rows }])` → Buffer of a
  minimal `.xlsx` (stored zip, own CRC-32, `[Content_Types].xml`, `_rels/.rels`,
  `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, one sheet per tab with inline strings,
  XML-escaped). Tests: zip entries and CRCs verified with a small reader in the test,
  sheet names and cell text read back, escaping of `<&"`.
- [X] T013 [US4] src/config-template.js (new entrypoint): `--out <file>` writes the
  workbook from the `config-tabs` definitions (header row + example row per tab);
  `npm run config:template` in package.json; CLI texts in every catalog. Tests: every
  defined tab is present, and each tab read back through `readTab` gives no warning
  (SC-003).

## Phase 6: Polish

- [X] T014 README.md: module table (`config-tabs`, `xlsx`, `config-template`), the site
  folder layout and the tab format (link contracts/site-folder.md content into the docs,
  no duplication); docs/design/site-structure.md marked as implemented;
  docs/next-session.md updated.
- [ ] T015 Senda in Drive (moved, headers added and built with zero warnings on
  2026-10-11; the toolbar checks below are still open): create `conf/` and `content/`,
  move the items, add headers to every tab; Preview from the toolbar and run
  quickstart.md steps 3-6; record the result in docs/design/sample-site.md.

## Dependencies

- T001 → US1 (T002-T004) → US2 (T005-T007).
- US3 (T008-T011) depends only on T001 and can run before or after US1/US2.
- US4 (T012-T013) needs T009; T012 can start any time.
- T014 after all stories; T015 last.

## Parallel opportunities

- T008 and T012 touch no shared file and can run alongside US1.
- Within US3, T008 alongside T009's tests.

## Implementation strategy

- MVP: Phase 1 + US1 (layout) + US2 (rights): the editor/admin split works end to end.
- Then US3 (headers) and US4 (template), each a releasable increment.
