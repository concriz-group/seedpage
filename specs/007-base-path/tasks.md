---
description: "Task list for sites served under a base path"
---

# Tasks: Sites Served Under a Base Path

**Tests**: mandatory (constitution IV).
- Each task writes its failing tests first.
- Each task ends with `npm run test:coverage` green and one atomic commit (single-line
  English message, no trailers).

## Phase 1: Foundational

- [X] T001 src/base-path.js:
  - `normalizeBasePath(value)` gives `''` or `/a/b`.
  - `withBasePath(files, base)`:
    - HTML: `href`, `src`, `srcset` (each candidate), `action`, `poster`, `data-index` with
      a single leading `/`;
    - `search-index.json`: entry `path`;
    - `_redirects`: both sides;
    - skipped: `//`, absolute, `#`, `mailto:`, `tel:` and values already under the base;
    - an empty base returns the same array.
  - Tests from contracts/output.md.

## Phase 2: User Story 1 - a site works under a subfolder (P1) 🎯 MVP

- [X] T002 [US1] src/theme-output.js: theme CSS `url()` written relative to the stylesheet's
  published path. Tests: the bytes are the same for any base, and the integrity matches the
  bytes. The senda build is checked.
- [X] T003 [US1] Search: the block carries `data-index="/search-index.json"`; the inline
  script in src/render.js reads it. Tests.
- [X] T004 [US1] src/site-config.js and src/pipeline.js: the base path comes from
  `base_path`, or else from the domain path.
  - A mismatch gives the warning `base_path_mismatch` (texts in every catalog).
  - The base path is an external stamp, so a change forces a full build.
  - `withBasePath` is applied to the emitted files.
  - Tests: subfolder build; the demo without a base path is byte-identical (golden).

## Phase 3: User Story 2 - full addresses (P1)

- [X] T005 [US2] Tests that the canonical link, share links, sitemap `<loc>` and robots
  `Sitemap:` line include the domain path; fix any gap.

## Phase 4: User Story 3 and 4 - state and GitHub Pages (P2)

- [X] T006 [US3] src/pipeline.js stops emitting `/build-state.json` as a file. In
  src/output-fs.js, `writeState(state, file)` and `readState(file)`. The CLI writers
  (build-site, build-all, watch) keep `<out>/build-state.json`. Tests.
- [X] T007 [US3] [US4] src/build-runner.js: the target branch layout is `docs/` (site plus
  `.nojekyll`) and `.cms/build-state.json`. A branch in the old root layout is cleared
  except `.git` and fully rebuilt. Tests with the fake git and filesystem.

## Phase 5: User Story 5 - robots.txt from Drive (P3)

- [X] T008 [US5] `robots` tab of `site.config`:
  - its lines become `robots.txt`, and the CMS adds the `Sitemap:` line;
  - `Sitemap:` lines in the tab are dropped with the warning `robots_sitemap_ignored`;
  - previews stay `Disallow: /`;
  - without the tab, today's file.

  Tests and catalog texts.

## Phase 6: Senda and polish

- [ ] T009 Senda (each external change confirmed):
  - `site.config` `domain` set to `https://concriz-sistemas.github.io/senda-site`;
  - local sites file targets set to the Pages address;
  - Publish from the toolbar; Pages enabled on `main` `/docs`;
  - browser check with zero failed requests;
  - search works;
  - `build-state.json` returns 404;
  - an incremental republish.

  Findings go in docs/design/sample-site.md.
- [X] T010 [P] Docs: README (base path, `robots` tab, target layout), docs/design/delivery.md,
  CLAUDE.md module list; coverage ratchet.
