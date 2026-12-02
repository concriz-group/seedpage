# Feature 071: annotated screenshots for the documentation

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): every screen and
dialog page shows a screenshot with numbered marks, taken by script so it can be taken again
whenever the interface changes.

## Requirements

- FR-001 `scripts/docs-screens.json` lists the screens: `id`, `path` in the author
  interface, `actions` (one of click, fill with value, hover, press, wait each) and `marks`
  (selector and a name the page text refers to).
- FR-002 The list is checked before anything runs; each mistake names its screen.
- FR-003 `npm run docs:shots -- --out <dir> [--only <id>] [--starter business]` starts the
  author interface on a starter site in memory, loads each screen fresh, draws numbered
  badges on the top left corner of each part (inside the picture, never on top of each
  other), saves `<id>.png` at twice the pixels and `<id>.json` with the marks in order.
- FR-004 A mark whose part is not on screen keeps its number, gets no badge, is listed in the
  output and recorded as not shown.

## Later

The list of sites and the wizard (they run in `npm start`, not the author demo), the editor,
its dialogs, layout mode and the template editor are added to the list as their pages are
written. The AI view is empty in the demo (no agents service), to be checked then.
