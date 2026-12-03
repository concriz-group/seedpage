# Plan: Inline rich text in the component dialog (081)

## Value

A paragraph keeps what it keeps today (`text`, `style: HEADING_n`, `bullet`) and, when its parts
differ, `runs: [{ text, bold?, italic?, href? }]` with `text` the runs joined. A paragraph with one
run and no italic is written in the old shape (`{ text, bold?, href? }`), so a value saved without
changes is stored as it was (FR-007, SC-002).

## Where it changes

| Place | Change |
|---|---|
| `author/model.js` | `cellToValue` reads each paragraph's inline `strong`, `em`, `a` into runs; `compactParagraph`; `paragraphsToDoc` and `docToParagraphs` between paragraphs and the editor's document (ProseMirror JSON: paragraph, heading, bulletList/listItem, marks bold, italic, link) |
| `author/tiptap.js` | Tiptap 3 bundled (`scripts/vendor-tiptap.js`, `npm run vendor:tiptap`, esbuild IIFE, global `SeedPageTiptap`), header naming versions and licences; a test checks it matches the pinned dev dependencies |
| `author/dialogs.js` | rich text fields (and the text part of title-and-text, and Edit text) become a Tiptap editor with a toolbar: block kind (Paragraph, Heading 2 to 4, kept for any other level already there), Bold, Italic, Bulleted list, Link; Link opens a small form (address, Choose page, Apply, Remove), Ctrl/Cmd+K; links allowed: http(s), mailto, tel, site pages (`cms-ref:`), `/` and `#` |
| `author/*.html` | load `tiptap.js` before `dialogs.js`; editor styles in `author.css` |
| `src/doc-edits.js` | `paragraphRequests` styles each run (bold, italic, link) |
| `src/example-doc.js` | `written` and `itemRun` write runs, with italic |
| `src/files-pages.js` | text between components keeps runs with italic |
| `src/mcp-components.js`, `src/mcp-tools.js` | agents read and write inline `**bold**`, `*italic*`, `[text](address)` inside a line |

The build already renders Doc runs (strong, em, a), and folder and Git sites go through
`example-doc.js`, so FR-009 follows from the writers.

## Checks

- Node tests: model conversions both ways and compaction; Docs requests per run; page files with
  runs; agents' inline marks; every starter's rich text values open and compact back unchanged
  (SC-002); the bundle's versions.
- Browser (Playwright on `npm run author:demo -- --starter restaurant`): bold, italic and a link to a
  page inside a sentence, Done, the canvas shows them; reopen shows them; paste from styled HTML
  keeps only allowed styles; axe-like check of the dialog (names, pressed states).
- `npm run test:coverage`, `npm run lighthouse` (published HTML unchanged by the editor itself).
