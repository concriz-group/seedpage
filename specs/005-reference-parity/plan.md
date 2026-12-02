# Implementation Plan: Reference Parity Components

**Branch**: `005-reference-parity` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

## Summary

Extend page summaries with tags, and `list-pages` with tag filtering, related pages,
dates, and a filter bar through a new CMS script. Add these components:
- `profile`/`profiles`, plus authors through metadata (byline and `page-author`), resolved
  by an async step like fragments;
- `share`, using a page context added to rendering;
- `facts`, `page-image`;
- a `gallery` variant for the carousel;
- breadcrumb starting at the section, with an optional home item.

The senda theme and the Senda Drive content close the parity. Decisions:
[research.md](research.md).

## Technical Context

Node ≥ 20, CommonJS, no new dependency; `node:test` with fake-DOM script tests; coverage
gate 90/90/89.

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility: one module per component; resolvers pure or with an injected loader | PASS |
| II. One source of truth: shared `fieldsOf` for keyed rows (teaser, profile); one share pattern table; tags normalized once | PASS |
| III. Simplicity: no share SDKs, no client-side data fetching | PASS |
| IV. Test-first | PASS |
| V. Multi-locale: all texts in catalogs; dates through `Intl` | PASS |
| VI. Security: share URLs encoded; no third-party scripts; links escaped by atoms | PASS |
| VII, VIII | PASS (N/A) |

## Structure

```text
src/components/ profile.js profiles.js page-author.js share.js facts.js page-image.js
               list-filter.client.js (+ list-pages, carousel, breadcrumb, teaser changes)
src/components/fields.js      # keyed-row helper shared by teaser and profile
src/page-summary.js           # tags
src/resolve-components.js     # tag/related lists, breadcrumb home, page image
src/resolve-people.js         # async: profiles and authors (injected loadTree)
src/render.js, render-blocks.js  # page context
themes/senda/                 # styles for all new components
```

## Delivery order

1. `fieldsOf` extraction (refactor), summary tags, list `tag` and `related`, `dates`.
2. Filter bar component and script.
3. `facts`, `carousel (gallery)`, breadcrumb home, `page-image`.
4. Page context in render; `share`.
5. `profile`, `profiles`, authors (`resolve-people`), byline, `page-author`.
6. Senda theme styles; Senda Drive content with topic-matched photos; real build; Chrome
   check.
7. Docs.
