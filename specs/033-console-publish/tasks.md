# Tasks: Publish from the console

**Input**: [plan.md](plan.md), [spec.md](spec.md)

## Phase 1: Foundational

- [x] T001 Move the NDJSON answer of src/ai-routes.js into src/stream-answer.js (+ test), used by both routes

## Phase 2: User Story 1 - publish what I edited (P1)

- [x] T002 [US1] Routes `/.cms/api/publish` GET/POST with steps, done, errors, busy and the Origin rule in src/publish-routes.js (+ test)
- [x] T003 [US1] Wire them in src/serve.js with the wizard's publish (+ test in src/serve.test.js)
- [x] T004 [US1] author/publish.js button and panel in author/index.html, author/editor.html, author/console.js, author/author.js, author/author.css; author/api.js `publishState`, `publish`
- [x] T005 [US1] Texts `author.publish.*` in locales/en.json and locales/pt-BR.json

## Phase 3: Polish

- [x] T006 README (module table, publishing), docs/next-session.md
- [x] T007 Check in the browser with a fake publish (no real GitHub write)
