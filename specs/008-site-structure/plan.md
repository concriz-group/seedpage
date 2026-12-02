# Implementation Plan: Site Structure in Drive and a Consistent site.config

**Branch**: `008-site-structure` | **Date**: 2026-10-11 | **Spec**: [spec.md](spec.md)

## Summary

- **Layout**: `discover` recognizes `conf/` + `content/` and maps them to the same site map
  as the flat layout, which still builds with a warning. Nothing after discovery changes.
- **Rights**: the site map names the folder whose sharing decides publishing rights
  (`content/`, or the site folder when flat); the build service asks the shared site
  resolver for it instead of using `site.root`.
- **Tabs**: one module defines every `site.config` tab (shape, header, required columns,
  example) and reads it, with warnings for a missing header or column.
- **Template**: a thin entrypoint writes `site.config.xlsx` from those definitions with a
  small own `.xlsx` writer.

Decisions: [research.md](research.md); format contract:
[contracts/site-folder.md](contracts/site-folder.md); entities:
[data-model.md](data-model.md).

## Technical Context

Node ≥ 20, CommonJS, no new dependency, `node:test`. Golden test: the demo site in the flat
and in the new layout produce the same files. Coverage gate stays at 90/90/89 or higher.

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility: `discover` alone knows the folder layout; `config-tabs` alone knows tab shapes; `xlsx` only encodes; the entrypoint only wires | PASS |
| II. One source of truth: tab definitions feed reading, warnings and the template; column synonyms stay in `config-keywords` | PASS |
| III. Simplicity: no dependency for `.xlsx`; no layout setting; flat layout read by the same walk | PASS |
| IV. Test-first: discovery, tabs, rights port and writer get failing tests first | PASS |
| V. Multi-locale: four new warning texts and the `key`, `value`, `line` synonyms in every catalog | PASS |
| VI. Security: rights still read with the editor's own token; builder stays read-only | PASS |
| VII. Environments | PASS (N/A) |
| VIII. Drive owns content: the CMS never moves files; governance stays Drive sharing | PASS |

## Structure

```text
src/discover.js           # area table (conf/content), flat fallback, misplaced items, rightsFolderId
src/config-tabs.js        # NEW: tab definitions + readTab(name, rows) -> { value, warnings }
src/site-config.js        # loadConfig reads each tab through config-tabs, returns warnings
src/grid.js               # gridFromTabs takes already-read pairs and rows
src/pipeline.js           # adds config warnings to the site warnings
src/site-resolver.js      # rightsFolderOf(site) from the cached site map
src/build-service.js      # capability read on rightsFolderOf(site)
src/serve.js              # one resolver shared by the API and the build service
src/xlsx.js               # NEW: workbook of string cells -> .xlsx bytes (pure)
src/config-template.js    # NEW: entrypoint, `npm run config:template -- --out <file>`
fixtures/site-fake.js     # new layout, headers on every tab, flat variant helper
locales/*.json            # warning texts and keyword synonyms
README.md, docs/design/site-structure.md   # module table, layout and tab format
```

## Delivery order

1. `config-tabs.js`: definitions and `readTab` for settings, list and `robots` tabs (pure,
   tests from the contract); warning texts and synonyms in every catalog.
2. `site-config.js` and `grid.js` read through it; pipeline reports the warnings. The demo
   site with headers on every tab builds with no new warning.
3. `discover.js`: new layout, flat fallback with `flat_site_layout`, `misplaced_item`,
   `rightsFolderId`; golden test flat vs new layout.
4. Rights: `rightsFolderOf` in the resolver, used by the build service; `serve.js` shares
   one resolver. Tests for a `content/`-only editor and reader.
5. `xlsx.js` and `config-template.js`; a test reads the produced workbook back and checks
   that reading it through `config-tabs` gives no warning (SC-003).
6. Fake demo site moved to the new layout; README module table; design doc.
7. Senda in Drive moved to `conf/` + `content/` and tabs given headers (Drive change, after
   the user confirms); quickstart run.

## Complexity Tracking

None.
