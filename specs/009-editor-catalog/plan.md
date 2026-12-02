# Implementation Plan: Component Catalog for Editors

**Branch**: `009-editor-catalog` | **Date**: 2026-10-11 | **Spec**: [spec.md](spec.md)

## Summary

- **Description per component**: each component module declares `editor` (fields,
  variants, example). Its texts are catalog keys, shared where the meaning is shared.
- **One example, three uses**: `example-doc.js` turns an example into Docs JSON for the
  catalog test and the library. `catalog-table.js` turns it into the clipboard table.
- **Site catalog**: `catalog.js` merges core and derived components. The service answers
  it at `GET /v1/sites/:site/catalog` for anyone who may Preview.
- **Toolbar**: a Components panel with search and Copy.
- **Library**: `npm run library` builds every component and variant with a theme, through
  the normal pipeline.

Decisions: [research.md](research.md); contracts: [contracts/catalog.md](contracts/catalog.md);
entities: [data-model.md](data-model.md).

## Technical Context

Node ≥ 20, CommonJS, no new dependency, `node:test`. The extension stays plain ES5-style
scripts loaded by the manifest, tested in Node.

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility: description in each component; `catalog` merges; `example-doc` converts; `catalog-table` formats; entrypoint wires | PASS |
| II. One source of truth: the example feeds test, library and clipboard; labels shared across components | PASS |
| III. Simplicity: copy/paste instead of a new OAuth scope; library through the existing pipeline | PASS |
| IV. Test-first: an editor test enforces every description, and each example is built in tests | PASS |
| V. Multi-locale: every purpose and label in every catalog; the toolbar texts too | PASS |
| VI. Security: same rights check as the other requests; no new scope; the clipboard HTML is built from escaped text | PASS |
| VII, VIII | PASS (N/A) |

## Structure

```text
src/components/*.js          # editor: { fields, variants, example }
src/components/index.js      # editorOf(name)
src/components/editor.test.js
src/example-doc.js           # example rows -> Docs API JSON (pure)
src/catalog.js               # siteCatalog (pure)
src/build-service.js         # catalog({ token, site }) with Preview rights
src/http-api.js              # GET /v1/sites/:site/catalog
src/serve.js                 # catalogOf(site) port
src/extension-bundle.js      # `component.` prefix
src/library.js, src/build-library.js   # library site (pure) + entrypoint
extension/catalog-table.js   # clipboard HTML and text (pure)
extension/toolbar-model.js, toolbar.js, content.js, background.js  # panel
locales/*.json               # component texts, toolbar texts
```

## Delivery order

1. `example-doc.js`, and `editor` for every component with their texts. The editor test
   builds each example with no warning (US1, SC-001).
2. `catalog.js` with derived components and theme variant labels (US1).
3. Service route and port, with rights (US2).
4. `catalog-table.js`, then the toolbar panel (model, view, controller, background)
   (US2).
5. Library builder and entrypoint (US3).
6. README, components design doc, handoff; manual check on Senda.

## Complexity Tracking

None.
