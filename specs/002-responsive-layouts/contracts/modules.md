# Contract: modules

All pure except `grid-presets.js` (reads files) and the `drive-client` addition.

## css-length

```js
parseLength(text)        // -> { text: '48rem', px: 768 } | null   ('0' -> { text: '0', px: 0 })
```

## grid

```js
gridFromTabs({ grid, breakpoints })      // Sheet tabs (rows) -> grid definition + warnings
async resolveGrid(siteDefinition, { presets, loadSheet, source })
  // -> resolved grid (data-model.md), never throws
  // loadSheet(fileId) -> tabs | throws; a throw becomes grid_source_unavailable
```

## grid-presets (adapter)

```js
loadPresets(dir = PRESETS_DIR)   // -> { default: Definition, 'bootstrap-5': ..., ... }
PRESETS                          // frozen, loaded once
```

## layouts

```js
parseLayout({ name, rows, grid, fileId })  // -> { layout, warnings }
BUILTIN_LAYOUTS                             // { 'single-column': Layout }
placeRegions(layout, grid)                  // -> Placement[] (data-model.md)
```

## grid-css

```js
gridCss(grid, layouts)   // -> CSS: custom properties per breakpoint, .page-grid tracks,
                         //    per layout and breakpoint region placement rules
```

`styles.buildStylesheet({ theme, grid, layouts, blocksUsed })` replaces the single
`layout` argument with the resolved grid and every layout used by the build.

## render

- Body regions (everything except `header`/`footer`) are always wrapped in
  `<div class="page-grid">`.
- A region renders as `<tag class="region region-<name> [styles]">`; the bare region name is
  no longer a class.

## parse-doc

`parseDoc(json)` adds `templateMetadata`. `fileIdFromUrl` also accepts
`docs.google.com/spreadsheets/d/<id>`.

## site-config

```js
async loadConfig(drive, siteMap)   // moved from pipeline; adds { grid, breakpoints } tabs
sheetToPairs(rows), sheetToObjects(rows)
```

## cache

```js
planBuild(siteMap, previousState, { externals = {} } = {})   // externals: { fileId: { modifiedTime } }
nextState(siteMap, previousState, builtDeps, now, { externals = {} } = {})
```

## drive-client

```js
getFileMeta(fileId)   // -> { id, name, mimeType, modifiedTime, md5Checksum? }
```

## report

`formatReport` links with `fileUrl(fileId, fileType)`: `sheet` → spreadsheets URL,
otherwise the Docs URL.
