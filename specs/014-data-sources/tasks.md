# Tasks: Data Sources

- [X] T001 Discovery: `data` folder in `content/` (and flat), with `siteMap.data[name] = {
  fileId, kind: sheet|json, … }` and `byId` kind `data`. Tests.
- [X] T002 `src/data-sources.js` (pure):
  - `collectionFromRows(rows)` and `collectionFromJson(text)` → `{ columns, items }`;
  - `applySources(tree, { collections, assets })` fills `cards` and `table` blocks, with
    `limit` and `sort`;
  - warnings for unknown and invalid sources.

  Tests.
- [X] T003 Pipeline: loads only the collections a page uses, caches them per build, records
  the collection as a page dependency, and emits `/data/<name>.json` for changed
  collections. The cache tracks data files. Tests with a FakeDrive Sheet and JSON.
- [X] T004 Catalog: `source`, `limit`, `sort` fields on `cards` and `table`; texts;
  library unchanged. Warning texts.
- [ ] T005 Docs (README, components.md §6.4 implemented, next-session); try it on Senda (a
  `trips` Sheet, with the user's OK for the Drive change).
