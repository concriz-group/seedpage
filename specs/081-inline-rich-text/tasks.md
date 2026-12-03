# Tasks: Inline rich text in the component dialog (081)

## Phase 1: the value

- [x] T001 Test and write in author/model.js: `cellToValue` reads inline strong, em and a into runs; `compactParagraph` gives the old shape for one plain run (src/author-model.test.js)
- [x] T002 Test that every rich text cell of every starter opens and compacts back to the stored value (SC-002)
- [x] T003 Test and write `paragraphsToDoc` / `docToParagraphs` (headings, consecutive bullets as one list, marks, page links kept as `cms-ref:`)

## Phase 2: the writers

- [x] T004 Test and write per-run styles in src/doc-edits.js `paragraphRequests` (bold, italic, link), checked through src/docs-fake.js
- [x] T005 Test and write runs with italic in src/example-doc.js and src/files-pages.js text(); the build renders them as strong, em, a on a folder site
- [x] T006 Test and write inline marks for agents in src/mcp-components.js (read and write) and the tools' descriptions in src/mcp-tools.js

## Phase 3: the editor

- [x] T007 Add pinned dev dependencies (@tiptap/core and extensions, esbuild), scripts/vendor-tiptap.js, `npm run vendor:tiptap`, author/tiptap.js; test the bundle header matches package.json
- [x] T008 The rich text editor in author/dialogs.js (toolbar, keyboard, link form with Choose page, allowed addresses), in component dialogs, the text part of title-and-text and Edit text; styles in author/author.css; labels in en, pt-BR, es
- [x] T009 Browser check on the restaurant starter (folder) and the demo (Drive fake): styles inside a sentence, reopen, paste, keyboard, names and pressed states
- [x] T010 `npm run test:coverage`, `npm run lighthouse`; docs/next-session.md; tell the docs session (seedpage-1d) the labels
