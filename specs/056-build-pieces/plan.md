# Implementation Plan: Build from precompiled pieces

**Branch**: `056-build-pieces` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

## Summary

Builds keep what they read and what they rendered. Docs come from the author interface's kept
copies and are read again only when Google shows them changed. Each page is joined from pieces:
its shell (head, translations, the template's own parts), its content (rendered from its Doc) and
its fragments (header, footer, rendered once per language). A piece is rendered again only when
what it used changed; a page is written again only when one of its pieces changed. The menu's
current page and the switcher's targets move to their scripts so the header is one piece per
language. A test proves joined pages equal pages rendered from scratch; a benchmark on a
generated 3000-page site measures before and after. Details: [research.md](research.md),
[data-model.md](data-model.md).

## Technical Context

**Language/Version**: Node.js (CommonJS, as the rest of `src/`), browser scripts in plain JavaScript
**Primary Dependencies**: none new (`crypto` for hashes, existing Liquid templates)
**Storage**: `build-state.json` (version 2) and a content-addressed piece folder next to it; the
author interface's `drive-cache/<site>` for kept Docs
**Testing**: `node:test`, coverage gate 90; whole-site comparison test; `npm run lighthouse` for
the published markup change
**Target Platform**: SeedPage local service, cloud service (`npm run serve`), CLI builds
**Project Type**: static site generator inside a CMS
**Performance Goals**: 3000 pages: header change under 1 min on Drive at 300 reads/min, under
10 s on a folder site; page change under 5 s
**Constraints**: byte-identical output between joined and from-scratch builds; Lighthouse 100s
kept; output still complete static HTML
**Scale/Scope**: sites up to several thousand pages, two or more languages

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I. Single responsibility, ports and adapters | New pure modules (`pieces.js`: keys and join; `page-shell.js`: the shell); storage behind an injected `piece-store` adapter (file and memory); the cached drive is the existing adapter |
| II. One source of truth | Kept Docs are the author interface's cache, not a second one; dependency data extends `cache.js`, not a parallel tracker |
| III. Simplicity | Shipped in steps, each useful alone (kept Docs first); no new dependency; pieces only where the measurement shows the cost |
| IV. Test-first | Each step starts from failing tests; the comparison test is written before pieces exist (it passes trivially, then guards every step) |
| V. English code, multi-locale product | No new user text except report lines (`cli.build.*`) added to every locale |
| VI. Security by default | Pieces are our own rendered HTML; the new client script follows the CSP (no inline script); `data-translations` is JSON escaped as an attribute |
| VII. Environment isolation | Piece store and caches live per site in its workspace or output folder |
| VIII. Drive owns content | Builds still only read; kept copies are invalidated by Drive's own `modifiedTime` |

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/056-build-pieces/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md        (next: /speckit-tasks)
```

### Source Code

```text
scripts/build-bench.js            # generated site, timings (npm run bench:build)
src/
├── pipeline.js                   # plans per piece; joins pages; per-page search/blocks kept
├── cache.js                      # state v2: pages, fragments, search, blocks; site-pages no longer global
├── pieces.js                     # NEW pure: piece keys, join (indent, post passes), page records
├── piece-store.js                # NEW adapter: content-addressed files; memory store for tests
├── page-shell.js                 # NEW pure: html/head/body shell of a page (from render.js)
├── render.js / render-nodes.js   # render a piece at depth 0 with a piece-scoped id counter
├── build-page.js                 # fragments resolved once per language unless page-bound
├── head.js                       # data-translations on <html>
├── serve.js / build-site.js      # builds through createCachedDrive (--cache for the CLI)
└── components/
    ├── nav.liquid / nav.client.js                      # aria-current set in the browser
    ├── language-switcher.liquid / .client.js (NEW)     # homes in HTML, translation in browser
    └── index.js                                         # `pageBound` per component
```

## Phases

1. **Measure**: `build-bench.js`, baseline recorded in `quickstart.md`.
2. **Kept Docs in builds**: cached drive in the service and CLI builds; benchmark again.
3. **Page-independent header**: menu and switcher scripts, `data-translations`, ids per piece;
   Lighthouse on all starters.
4. **Comparison test** over the demo site and every starter (scratch vs incremental sequence).
5. **Pieces**: piece store, fragment pieces once per language, content pieces per page, join,
   state v2, per-page search and blocks; benchmark again.
6. **Page list changes**: `site-pages` out of globals, summary blocks re-resolved from kept
   summaries; sitemap and search index on every change; benchmark again.

## Complexity Tracking

None: no constitution violations.
