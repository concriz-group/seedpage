# Implementation Plan: Core Components

**Branch**: `004-core-components` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-core-components/spec.md`

## Summary

- **Component modules**: every block becomes a module in `src/components/` with one
  contract (render, CSS, optional client script, defaults), behind a single registry.
  Existing blocks move there first, as pure refactors.
- **Atoms**: title, button, image and rich text are shared by every composite.
- **New components**: `title`, `button`/`buttons`, `separator`, `teaser`, `carousel`,
  `tabs`, `breadcrumb` and `toc`. `list-pages` gains `cards`/`teasers` variants, `sort`
  and `limit`.
- **Page summaries**: lazily loaded, they feed teasers, lists and breadcrumbs, and add
  build dependencies.
- **Naming convention**: a class-namespace test enforces it, and the `base`/`senda` CSS
  migrates with it.
- **Derived components**: themes declare them, resolved right after parsing.
- **Senda content**: rebuilt in Drive with Picsum photos.

Design decisions: [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript, Node.js ≥ 20 (CommonJS)

**Primary Dependencies**: none new

**Storage**: none; summaries are computed per build

**Testing**: `node:test`; the namespace test over the registry; fake-DOM tests for the
carousel and tabs scripts; browser checks in Chrome

**Target Platform**: static HTML/CSS with minimal ES5-compatible client scripts

**Project Type**: CLI / static site generator

**Performance Goals**: summaries loaded only when a page uses a component that needs them

**Constraints**: works without scripts; no motion without consent; existing pages unchanged
except the documented class migration

**Scale/Scope**: about 18 component modules, 8 new, 2 client scripts, 7 warnings, 10
visitor texts

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Single responsibility | one module per component; registry; summaries, breadcrumb, toc and derived resolution are pure functions | PASS (also fixes the split between renderers and their CSS) |
| II. One source of truth | atoms shared by every composite; one summary per page; one registry | PASS |
| III. Simplicity | no framework; derived components are data; no level-4 renderers | PASS |
| IV. Test-first | each component test-first; namespace test; client scripts on a fake DOM | PASS |
| V. Multi-locale | all control labels and announcements from catalogs | PASS |
| VI. Security | all text escaped through `html.js`; no inline handlers; scripts hashed with integrity | PASS |
| VII. Environments | nothing environment-specific | PASS |
| VIII. Drive owns content | component tables, metadata and photos live in Docs | PASS |

Post-design re-check: PASS. Complexity Tracking: not needed.

## Project Structure

```text
src/components/
├── index.js            # registry: COMPONENTS, BLOCK_TYPES, clients
├── atoms.js            # image, heading, button, rich
├── text.js hero.js cards.js columns.js cta.js image.js gallery.js table.js
├── video.js embed.js accordion.js search.js list-pages.js site-logo.js nav.js
├── title.js button.js separator.js teaser.js carousel.js tabs.js breadcrumb.js toc.js
├── carousel.client.js tabs.client.js nav.client.js search.client.js
src/page-summary.js     # summarize(tree, page)
src/resolve-components.js  # teasers, breadcrumb, toc, derived; list-pages moves here
src/render-blocks.js    # dispatch + unknown-block fallback + fragment
src/styles.js           # CSS from the registry
src/theme-manifest.js   # components section
themes/base, themes/senda   # class migration; senda styles for new components
```

## Delivery order

1. Registry and atoms. Move existing blocks into modules: one commit per group, no markup
   change.
2. Naming convention: the namespace test, then the per-component class migration with the
   `senda`/`base` CSS and the search script in the same commits.
3. Atoms as components: `title`, `button`/`buttons`, `separator`.
4. Page summaries and lazy loading; `list-pages` settings and variants.
5. `teaser`, with auto-fill and dependencies.
6. `carousel` and `tabs`, with their client scripts.
7. `breadcrumb` and `toc`.
8. Derived components: manifest, resolution, scopes.
9. `senda` styles for the new components; Senda content v1 in Drive; real build and browser
   check.
10. Docs: `components.md` statuses, README, CLAUDE.md.
