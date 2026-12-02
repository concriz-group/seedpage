# Implementation Plan: Content types

**Branch**: `037-content-types` | **Date**: 2026-11-23 | **Spec**: [spec.md](spec.md)

## Summary

A site admin defines models (fields with types, a detail template, channels) in
`conf/models/`; editors write items as one-table files in `content/items/<model>/`. The
build turns each item × channel of the site into one more page of the site's page list,
under its channel's parent page, composed from the model's template whose locked
components take item fields through a `fields` binding column. Because detail pages are
ordinary entries of the page list, nav, breadcrumb, lists, search, sitemap, cache and
preview work unchanged; `list-pages` learns to select, sort and filter by typed fields; the
console gets a Content section with forms generated from the model. Research:
[research.md](research.md).

## Technical Context

**Language/Version**: Node 22, CommonJS; author interface in plain browser JavaScript.
**Primary Dependencies**: none new (googleapis, liquidjs, sharp, isomorphic-git as today).
**Storage**: the site store (`drive-store.js`, `files-store.js`, Git sync); models are
configuration tabs, items are page-shaped files.
**Testing**: `node:test`, FakeDrive, `docs-fake.js`, files store on temp folders; coverage
gate 90.
**Target Platform**: the local CMS (`npm run cms`), CI builds, static output.
**Project Type**: single project (core + adapters + author UI).
**Performance Goals**: a model adds no Doc reads for pages that do not show items; an
unchanged item is not read again (cache by stamp, as pages).
**Constraints**: static output only; the build only reads; values never break a build.
**Scale/Scope**: hundreds of items per model, a handful of models per site.

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I. SRP, ports and adapters | New pure modules (`model-sheet`, `item-fields`, `item-pages`, `item-binding`); store adapters only gain item writes; no adapter logic in the core. |
| II. One source of truth | Detail pages reuse the page list, summaries, head, sitemap, list-pages; value rules once in `author/model.js` (`itemValueError`) used by build and console; rows from values by the existing `rowsOf`. |
| III. Simplicity | No new component, no new pipeline; console model editor and MCP left out; cross-site (P3) last and opt-in. |
| IV. Test-first | Each module and each build behaviour starts with a failing test on the demo fixture; SC-006 guarded by a byte-identical build test. |
| V. English code, multi-locale | Field and model labels per language; every warning code and console text in every `locales/*.json`. |
| VI. Security | Values rendered through components (escaped as today); link values through the existing safe-href rule; cross-site reads only of sites the receiving site lists, with the credential's Drive rights. |
| VII. Environments | No new environment variables; `item_sources` names sites from the existing registry. |
| VIII. Drive owns content | Items live in Drive (or the repo); the build only reads; writes through the store. |

Result: pass. Re-checked after design: pass (one deviation from the spec noted below).

**Spec deviation, confirmed by the owner 2026-11-23**: items live under
`content/items/<model>/` with free subfolders (research R2), so the model and address are
known without reading every item; FR-006 updated.

## Project Structure

### Documentation (this feature)

```text
specs/037-content-types/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── model-and-item-formats.md
│   └── author-api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── model-sheet.js         new: a model's tabs -> { name, label, template, roles, fields, channels }, warnings
├── item-fields.js         new: an item's parsed blocks + model -> typed values, warnings (rules from author/model.js)
├── item-pages.js          new: items × channels -> detail page entries, clash and channel checks
├── item-binding.js        new: a template's `fields` bindings + item values -> locked components' rows
├── discover-site.js       + conf/models, content/items trees (model from the first folder)
├── site-context.js        + models parsed; templates know allowed_models
├── template-sheet.js      + `fields` column, `allowed_models`; no editable-container warning for model templates
├── site-languages.js      + item language folders; detail pages appended after page placement
├── pipeline.js            + item settings (model template, roles), canonical elsewhere, /data/<model>.json, sitemap filter
├── build-page.js          + binding step for detail pages
├── page-summary.js        + summaries of items (roles, model, fields)
├── resolve-components.js  + list-pages: model, field sort, filter
├── components/list-pages.js  + options model, filter in editor fields
├── drive-store.js, files-store.js, author-write.js, doc-edits.js  + createItem, saveItem, moveItem, deleteItem
├── author-read.js, author-routes.js  + models, items, item
├── build-all.js / site registry  + other sites' stores for item_sources (P3)
author/
├── content.js             new: Content section (models, items, form)
├── dialogs.js             + input kinds date, datetime, number, boolean, tags
├── model.js               + itemValueError, item values <-> rows
locales/*.json             + warnings, console texts
fixtures/site-fake.js      + event model, templates, items
docs/design/core-model.md  + models and items section; README module table
```

**Structure Decision**: single project, as today; new pure modules beside the build modules
they extend.

## Phases (each ends green with coverage ≥ 90)

1. **Models and items read** (US1 foundation): `model-sheet`, discover `conf/models` and
   `content/items`, `item-fields`, site context; warnings and locales.
2. **Detail pages** (US1, MVP): `item-pages` (one channel per site, parent required,
   allowed models, slug clashes), binding in `build-page`, head and summaries from roles;
   demo fixture with the `event` model; SC-006 identity test.
3. **Lists and data** (US3): `list-pages` model/sort/filter with injected `now`;
   `/data/<model>.json`.
4. **Console** (US2): reads and writes on both stores, Content section, form kinds,
   preview; Git commit per item operation.
5. **Languages**: item language folders, translated and shared fields, alternates.
6. **Several sites** (US5, P3): `item_sources`, reading other stores, canonical and
   sitemap.
7. **Docs and a starter**: `core-model.md` section, README modules, one starter with a
   model (events) to show the feature.

## Complexity Tracking

| Addition | Why needed | Simpler alternative rejected because |
|---|---|---|
| Reading other sites' stores in a build (P3) | an item published on several sites with one canonical address (US5) | copying items between sites makes two sources of truth |
| `fields` binding column in templates | fixed layout fed by item fields without code (FR-016) | a component per model needs a developer, the point of the feature |
