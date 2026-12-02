# Implementation Plan: Advanced options hidden by default

**Spec**: [spec.md](spec.md)

## Approach

- `author/shell.js` keeps the preference (`seedpage-author-advanced` in localStorage, beside
  the language), puts a checkbox in the user menu and the class `is-advanced` on `<html>`;
  `shell.advanced()` reads it. A change calls the screen's re-render callback.
- `author/author.css`: `html:not(.is-advanced) [data-advanced] { display: none }`. Static
  entries get `data-advanced` in the HTML; built ones (menu items, the Layout mode, the
  settings group) get it in JS.
- `author/model.js` `consoleView(hash, advanced)`: the view an address opens, Pages for an
  unknown view or a hidden one (tested in `src/author-model.test.js`).
- No server change: the routes stay; only what the screens offer changes.

## Constitution Check

Pure rule in the model with tests; texts in every locale; no feature removed.
