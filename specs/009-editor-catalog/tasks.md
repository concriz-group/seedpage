---
description: "Task list for the component catalog for editors"
---

# Tasks: Component Catalog for Editors

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/catalog.md](contracts/catalog.md)

**Tests**: mandatory (constitution IV).
- Each task writes its failing tests first.
- Each task ends with `npm run test:coverage` green and one atomic commit (single-line
  English message, no trailers).

## Phase 1: Foundational

- [X] T001 src/example-doc.js: `exampleDoc({ documentId, title, blocks: [{ name, variants,
  rows }] })` → Docs API JSON. A heading per block when given, then the table: first row
  `name (variants)`, then the rows. Cells are a string, `{ image: alt }` (inline image with
  a stable placeholder URI), `{ link: text, href }` or `{ list: [string] }`. Tests: the
  parser reads each cell kind back as `text`/`richtext`, `image`, `link` and a list.

## Phase 2: User Story 1 - every component describes itself (P1) 🎯 MVP

- [X] T002 [US1] src/components/index.js `editorOf(name)`;
  src/components/editor.test.js:
  - every registered component (and `fragment`) has `editor` with `fields`, `variants`
    and a non-empty `example`;
  - `component.<name>.purpose` and every used field and variant label exist in every
    locale;
  - each example built with `build` on a FakeDrive page renders that component's root
    class and gives no warning.

  Add `editor` to every component module, plus the texts in `locales/en.json` and
  `locales/pt-BR.json`. Shared `component.field.*` and `component.variant.*` keys come
  first. Commit in groups of related components (atoms; content; containers; lists and
  navigation; people and page), each commit green.
- [X] T003 [US1] src/catalog.js `siteCatalog({ themeComponents, siteComponents })` →
  sorted entries:
  - derived components take their base's fields, variants and example, with `fixed` and
    `defaults`;
  - `site.config` wins over the theme for the same name;
  - unknown bases are left out.

  Tests.

## Phase 3: User Story 2 - the editor finds and adds a component (P1)

- [X] T004 [US2] Service:
  - src/build-service.js `catalog({ token, site })` needs Preview rights;
  - src/http-api.js `GET /v1/sites/:site/catalog` → `{ components }`;
  - src/serve.js wires `catalogOf(site)`: the resolver's site map, `loadConfig`, the
    theme from `themes`, then `siteCatalog`, cached for the resolver's time to live.

  Tests for rights (reader allowed, outsider forbidden), unknown site and the answer shape.
- [X] T005 [P] [US2] extension/catalog-table.js `clipboardTable(entry, t)` → `{ html,
  text }` per contracts/catalog.md, with escaping and `[label]` image cells. Load it in
  the manifest. Tests.
- [X] T006 [US2] The toolbar panel:
  - src/extension-bundle.js adds the `component.` prefix;
  - extension/background.js handles `catalog`;
  - extension/toolbar-model.js: `components` button, catalog states (loading, open,
    query, copied, failed), view with the filtered list;
  - extension/toolbar.js renders a search field, the list and Copy buttons, plus the
    fallback textarea;
  - extension/content.js copies with `navigator.clipboard.write` and falls back.

  New texts (`extension.components*`) go in every locale. Tests for model, view, render
  and controller (the clipboard is a dependency). Bump the extension to 0.2.0.

## Phase 4: User Story 3 - the component library (P2)

- [X] T007 [US3] src/library.js `librarySite({ catalog, theme, t })` → `{ files, docs,
  sheets, rootId }` for a FakeDrive:
  - an index page;
  - one page per component, with a section per variant built from the example;
  - "write this table" and the fields as a table;
  - a `site.config` with the theme.

  src/build-library.js entrypoint (`--theme`, `--out`, `--locale`); `npm run library`;
  CLI texts. Tests: every component has a page and the build gives no warning.

## Phase 5: Polish

- [X] T008 README (catalog, panel, library, module table), docs/design/components.md §6.1
  marked implemented, CLAUDE.md modules and commands, docs/next-session.md.
- [ ] T009 Manual check (with the user): restart the service, reload the extension, run
  quickstart steps 3-6 on Senda; record in docs/design/sample-site.md.

## Dependencies

- T001 → T002 → T003 → T004 → T006.
- T005 needs only the contract and can run anytime.
- T007 needs T002 and T003.
- T008 after everything; T009 last.

## Implementation strategy

- MVP: T001-T006, so the editor finds and copies components in the Doc.
- Then the library (T007).
