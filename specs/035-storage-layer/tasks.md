# Tasks: Storage layer

**Input**: [spec.md](spec.md), [docs/design/storage.md](../../docs/design/storage.md)

## Phase 1: User Story 1 - the interface and the Drive adapter (P1)

- [x] T001 [US1] Site store contract and the Drive adapter in src/drive-store.js (+ test)
- [x] T002 [US1] Build (src/pipeline.js, src/site-context.js, src/catalog.js) reads through the store
- [x] T003 [US1] Author reads and writes (src/author-read.js, src/author-routes.js) through the store; Docs/Sheets URLs from `openUrl`
- [x] T004 [US1] Service, runner, multi-site, previews and tools give a store (src/serve.js, src/build-runner.js, src/build-all.js, scripts)
- [x] T005 [US1] The console hides "Open in Google Docs" when the store has no raw file

## Phase 2: User Story 2 - the files adapter (P1)

- [x] T006 [US2] Files store read side: map, page (model to blocks), tabs, bytes over a folder in the starter format (src/files-store.js + test)
- [x] T007 [US2] Stable component ids in page files; links as site paths, images as file paths resolved by the build
- [x] T008 [US2] Files store writes: the author operations over a folder (src/files-pages.js page content, src/files-drive.js files; tests in src/files-write.test.js)
- [x] T009 [US2] `npm run cms` (add a site by its folder's full path) and the demo (`--starter`) open a folder site; the client names files by store references and opens raw files only where the store has them

## Phase 3: User Story 3 - Git sync (P1)

- [x] T010 [US3] Spike: SQLite (better-sqlite3) with liteque, else Sidequest, on macOS, Windows and Linux; then the queue per site behind src/outbox.js (+ test): serial, merge, backoff, resume
- [x] T011 [US3] Commit per operation, grouped push, periodic pull, sync state in the top bar
- [x] T012 [US3] Conflicts per component, field by field, keep one

## Phase 4: User Story 4 - the wizard (P2)

- [x] T013 [US4] "Google Drive or GitHub" in the wizard; publishing from the site's repository

## After phase 4 (found 2026-11-23)

- [x] T014 A "Data" section in the console: the site's collections (content/data: menus, products, classes) as editable tables, for Drive and Git sites alike; seven of the nine starters depend on them
- [x] T015 Merge a collection file item by item (its first field as identity), not as one value
