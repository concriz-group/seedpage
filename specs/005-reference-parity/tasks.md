---
description: "Task list for reference parity components"
---

# Tasks: Reference Parity Components

**Tests**: Mandatory (constitution IV): each task test-first, `npm run test:coverage`
green, one atomic commit; new texts and warnings in every catalog in the same commit.

## Phase 1: Foundations

- [X] T001 Extract `fieldsOf(block, keys)` from `teaserFields` into
  src/components/fields.js with tests; the teaser uses it (pure refactor)
- [X] T002 [US1] Summary tags in src/page-summary.js (`{ key, label }` list); tests

## Phase 2: User Story 1 - lists by tag (P1) 🎯 MVP

- [X] T003 [US1] `list-pages`: `tag | x` setting, `related` variant (shared tags, then date,
  then path; self excluded), `meta` per item (tags, date); tests in
  src/components/list-pages.test.js
- [X] T004 [US1] `list-pages (dates)` with `<time>` formatted by the site language; tests
- [X] T005 [US1] Filter bar: `data-tags` on items, `data-filter` list hook,
  `list-filter` registry entry with src/components/list-filter.client.js (toggle buttons,
  `aria-pressed`, live count), fake-DOM tests, loaded only with `filter`; texts
  `site.filter.*`

## Phase 3: User Story 4 and 5 - facts, gallery, breadcrumb, page image (P2)

- [X] T006 [P] [US4] `facts` component (`dl`, `incomplete_fact`); tests
- [X] T007 [P] [US4] `carousel (gallery)` without `unnamed_item`; tests
- [X] T008 [US5] Breadcrumb starts at the section; `(home)` variant and `home | label` row;
  `site.breadcrumb.home`; nothing with fewer than two items; tests
- [X] T009 [US6] `page-image` component and resolver from the current page summary; tests

## Phase 4: User Story 3 - share (P2)

- [X] T010 [US3] Page context (`page: { url, title }`) through render; `share` component with
  the pattern table, `networks` row, `unknown_share_network`, `share_without_domain`;
  texts `site.share.*`; tests

## Phase 5: User Story 2 - profiles and authors (P1)

- [X] T011 [US2] `profile` component (photo, name, roles, links with network names,
  initials); tests
- [X] T012 [US2] src/resolve-people.js: `profiles` from fragment links (`not_a_profile`) and
  `author` metadata (byline after the first h1, `page-author` block, `author_without_profile`);
  dependencies; pipeline wiring; tests

## Phase 6: User Story 7 - Senda (P3)

- [X] T013 [US7] senda theme styles: filter bar, facts, profile cards and grid, share icons,
  byline, accordion plus/minus, page image
- [X] T014 [US7] Senda Drive content rebuild with topic-matched Picsum IDs: authors,
  about, FAQ (image, accordion, sidebar), adventures (tags, gallery, facts, share, tabs),
  adventures page with filter, articles with author, share, related; real build with zero
  warnings; Chrome check; findings in docs/design/sample-site.md

## Phase 7: Polish

- [X] T015 Docs (components.md catalog, README, CLAUDE.md) and coverage ratchet
