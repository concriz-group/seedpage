# Implementation Plan: Responsive Layouts (Configurable Grid and Breakpoints)

**Branch**: `002-responsive-layouts` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-responsive-layouts/spec.md`

## Summary

Replace the hard-coded breakpoints and two-column grid with data: grid presets shipped as
JSON (`presets/grid/`), resolved with the site's `grid`/`breakpoints` tabs and optional
shared Sheets through a pure `grid` module. Layout Sheets gain mobile-first
`width-<bp>`/`order-<bp>` columns, parsed by a pure `layouts` module that also computes
explicit grid placements. A pure `grid-css` module writes one full-bleed, N-column page
grid with literal `@media` breakpoints; blocks switch to container queries. Two existing
defects (region/block class collision, stylesheet with only the first layout) are fixed
first. Design decisions: [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript, Node.js ≥ 20 (CommonJS); CI on Node 22

**Primary Dependencies**: none new

**Storage**: JSON presets in `presets/grid/`, bundled with the code; `build-state.json`
records shared grid Sheets

**Testing**: `node:test` + `node:assert`; `npm run test:coverage` (90/90, branches ratchet 81)

**Target Platform**: Node CLI producing static HTML/CSS; evergreen browsers (CSS Grid,
container queries)

**Project Type**: CLI / static site generator (single project)

**Performance Goals**: no measurable build-time change; one extra Drive metadata call per
shared grid Sheet per build

**Constraints**: no JavaScript added to sites; CSS limited to declared breakpoints and used
layouts; offline unit tests

**Scale/Scope**: 3 presets, ≤ ~8 breakpoints, a handful of layouts per site, 10 warning codes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Single responsibility, ports and adapters | `css-length`, `grid`, `layouts`, `grid-css` are pure; preset files read by an adapter; shared Sheets through injected `loadSheet`; config loading leaves `pipeline` | PASS |
| II. One source of truth | one length parser, one Drive URL parser (extended), one link builder for reports; theme stays the only owner of `--max-width`/`--space-lg` defaults | PASS (fixes the two-place layout read in templates) |
| III. Simplicity | values only, no framework adapter; no per-page grid; no new dependency | PASS |
| IV. Test-first | preset consistency test; each module test-first; coverage kept or raised | PASS |
| V. English codebase, multi-locale product | 10 new warning texts in `en` and `pt-BR` | PASS |
| VI. Security by default | Sheet values validated against a strict grammar before reaching CSS (no injection into the stylesheet); shared Sheets read with the existing read-only identity | PASS |
| VII. Environment isolation | shared grid Sheets are referenced by link in `site.config`; export/import must remap them (noted in `docs/design/environments.md`) | PASS |
| VIII. Drive owns content | grid and layouts stay in Drive Sheets | PASS |

Post-design re-check: PASS, no violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/002-responsive-layouts/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── grid-preset.md
│   ├── site-config-and-layout.md
│   └── modules.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
presets/grid/
├── default.json             # new: today's arrangement
├── bootstrap-5.json         # new
└── tailwind-4.json          # new
src/
├── css-length.js            # new, pure: length grammar + px for ordering
├── grid.js                  # new, pure: definitions, extends chain, merge, validation
├── grid-presets.js          # new adapter: loads presets/grid/*.json
├── layouts.js               # new, pure: layout Sheet parsing, built-ins, placements
├── grid-css.js              # new, pure: grid and placement CSS
├── site-config.js           # new: loadConfig and sheet helpers moved from pipeline
├── styles.js                # composes grid-css; hero block on container queries
├── render.js                # page-grid always; region-<name> classes
├── parse-doc.js             # templateMetadata; spreadsheet links
├── pipeline.js              # wiring: grid, layouts, built-in fallback, externals
├── cache.js                 # externals in planBuild/nextState
├── drive-client.js          # getFileMeta (real + fake)
└── report.js                # fileUrl by file type
locales/en.json, pt-BR.json  # 10 editor.warning.* keys
fixtures/site-fake.js        # grid tabs, width-<bp> layout, minimal-site fixture
docs/design/layouts.md       # new: grid model, presets, future grid adapter
```

**Structure Decision**: single project, as today. New pure modules sit next to `styles.js`
and `resolve.js`; presets follow the `locales/` pattern (data at the root, one loader).

## Delivery order

1. Fixes: region classes; stylesheet for every used layout.
2. Refactor: `site-config.js` out of `pipeline.js`.
3. US1: `css-length` → `grid` → presets + loader → `grid-css` breakpoints/custom properties.
4. US2: `layouts` (parse, legacy `width`, inheritance, packing) → `grid-css` placements →
   render/pipeline wiring.
5. US3: container queries in regions and blocks.
6. US5: built-in layout, `templateMetadata`.
7. US4: spreadsheet links, `getFileMeta`, externals in cache.
8. Warnings texts, report links, docs (`layouts.md`, README table, CLAUDE.md, i18n of new
   keys), quickstart run.

## Complexity Tracking

Not needed.
