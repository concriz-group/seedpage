# Implementation Plan: Sites Served Under a Base Path

**Branch**: `007-base-path` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

## Summary

- **Base path**: the core keeps emitting site paths, and one final pure step adds the base
  path to HTML attributes, the search index and redirects.
- **Theme CSS**: it uses `url()` references relative to the stylesheet, so integrity
  survives any base path.
- **Where the base comes from**: the path of the site's domain, or an explicit `base_path`.
  A change forces a full build.
- **Build state**: it leaves the served files. Git targets publish `docs/` with
  `.nojekyll`, and keep the state in `.cms/`.

Decisions: [research.md](research.md); contract: [contracts/output.md](contracts/output.md).

## Technical Context

Node ≥ 20, no new dependency, `node:test`. Golden test for "no base path, same bytes".

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility: `base-path.js` does only prefixing; writers own where the state goes | PASS |
| II. One source of truth: the prefix rule lives in one module, not in every renderer | PASS |
| III. Simplicity: no `<base>` element, no URL helper threaded through the core | PASS |
| IV. Test-first | PASS |
| V. Multi-locale: one new warning text in every catalog | PASS |
| VI. Security: the Drive file IDs in the state are no longer public; integrity is kept | PASS |
| VII, VIII | PASS (N/A) |

## Structure

```text
src/base-path.js            # basePathOf(config) and withBasePath(files, base)
src/theme-output.js         # relative url() in theme CSS
src/render.js               # search block data-index; script reads it
src/pipeline.js             # base path external stamp; apply step; state not a file
src/output-fs.js            # writeState/readState with a state file path
src/build-runner.js         # docs/ + .cms/ layout, .nojekyll, migration
src/site-config.js          # base_path key, mismatch warning
```

## Delivery order

1. `base-path.js`: normalization and the HTML, index and redirect rewriting (pure, unit
   tests from the contract).
2. Relative `url()` in theme CSS; `data-index` on search.
3. Config: `base_path`, derivation from the domain, warning; pipeline apply step and
   stamp; golden test.
4. State out of the files; CLI writers keep `<out>/build-state.json`.
5. Runner layout `docs/` + `.cms/`, `.nojekyll`, migration of old branches.
6. `robots` tab in `site.config` (FR-009), warning text.
7. Senda: domain set to the Pages address (Drive change, confirmed); Publish; enable
   Pages; browser check; docs.
