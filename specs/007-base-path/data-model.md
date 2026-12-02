# Data Model: Base Path

- **Base path**: `''` or `/segment[/segment…]`. It comes from `site.config` `base_path`, or
  else from the path of `domain`.
- **Config warning**: `base_path_mismatch` `{ basePath, domainPath }`.
- **Target branch layout**: `docs/` (served), `docs/.nojekyll`, `.cms/build-state.json`.
- **Build result**: `files` no longer includes `/build-state.json`; `state` is written by
  each writer.
