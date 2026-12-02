# Feature 072: documentation generator

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): pages SeedPage can
write about itself are generated from the product, so they never drift.

## Requirements

- FR-001 `npm run docs -- --out <site folder> [--library <address>]` writes, into a site kept
  as a folder, `content/pages/en/docs/components/index.json` (the catalog, one table per
  group) and one page per component (fragments left out), each with page settings on the
  `docs` template.
- FR-002 A component page: purpose; a link to the component library; fields (label, key,
  kind explained, required) with how rows are written for the component's form; variants
  (label and what to write in the first cell); the example as the Doc table; the example as
  the page file's JSON block.
- FR-003 Component blocks get stable ids from language, page and position.
- FR-004 Generated pages that are no longer produced are removed with their settings;
  hand-written pages are never touched.
- FR-005 English now; the texts of the pages are kept per language in src/docs-pages.js so
  pt-BR and es can be added later.

## Later

References (settings, page properties, warnings, CLI, MCP tools), per-component docs texts,
markup and accessibility sections, and a CI check that the site's generated pages are current.
