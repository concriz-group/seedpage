# Data Model: Responsive Layouts

## Grid definition (input: preset file, shared Sheet or `site.config`)

| Field | Type | Rules |
|---|---|---|
| `extends` | preset name or Drive link | optional; resolved first; cycle or depth > 5 → warning |
| `columns` | integer | 1–24; otherwise ignored + `invalid_grid_value` |
| `gutter` | length | see Length; empty = inherit |
| `container` | length | default container max width; empty = inherit |
| `breakpoints[]` | Breakpoint rows | merged by `name` |

## Breakpoint

| Field | Type | Rules |
|---|---|---|
| `name` | identifier | slugified (`2XL` → `2xl`); duplicate in one source → last wins + `duplicate_breakpoint` |
| `minWidth` | length | required for a new breakpoint; empty on an override = inherit |
| `container` | length | optional; empty = inherit from the smaller breakpoint |
| `gutter` | length | optional; empty = inherit from the smaller breakpoint |

## Length

`0`, or a number followed by `px`, `rem`, `em`, `pt`, `pc`, `in`, `cm`, `mm`, `Q`
(case-insensitive unit, written back as entered). Anything else → ignored +
`invalid_grid_value`. A `px` equivalent is kept for ordering only.

## Resolved grid (output of `resolveGrid`)

```js
{
  columns: 12,
  gutter: '1.5rem' | null,        // null -> theme --space-lg
  container: '68rem' | null,      // null -> theme --max-width
  breakpoints: [                  // ascending by px; first one covers smaller screens too
    { name: 'sm', minWidth: '0', px: 0, container: null, gutter: null },
    { name: 'md', minWidth: '52rem', px: 832, container: null, gutter: null },
  ],
  sources: ['<sheetFileId>'],     // shared Sheets read, for change detection
  warnings: [],
}
```

Merge: `default` → extends chain (deepest first) → site `grid`/`breakpoints` tabs. Empty
values never overwrite. Two breakpoints with the same `px` → both kept,
`unreachable_breakpoint` for the later one.

## Layout (Sheet in `/layouts/`, or built-in)

Header row, one row per region:

| Column | Rules |
|---|---|
| `region` | slugified region name |
| `order` | DOM order of regions (existing) |
| `tag` | `header`, `main`, `section`, `aside`, `footer`, `nav`, `div`; default `section` |
| `required` | yes/no keyword (existing) |
| `width` | legacy: value for the first breakpoint with `px > 0` |
| `width-<bp>` | Width value; unknown `<bp>` → column ignored + `unknown_breakpoint` |
| `order-<bp>` | integer; visual order from `<bp>` up |

Width value: integer `1..columns`, `full`, `hidden`, or `n/d` → `round(n/d × columns)`,
min 1. Invalid → ignored + `invalid_layout_width`. `main` + `hidden` → ignored +
`main_region_hidden`.

## Region placement (output of `placeRegions`)

Per breakpoint, after mobile-first inheritance (empty cell = smaller breakpoint's value;
nothing at all = content span) and packing:

```js
{ breakpoint: 'md', region: 'main', column: { start: 1, end: 9 } | 'full', order: 0, hidden: false }
```

`start`/`end` are 1-based positions within the content tracks; the CSS maps them to grid
lines after `content-start`.

## Template

`parseDoc` output gains `templateMetadata` (key → scalar). The layout of a template is
`templateMetadata.layout` (name or link). `metadata.layout` in a template →
`template_layout_in_metadata`, ignored.

## Build state

`build-state.json` `files` also records shared grid Sheets (`fileId → modifiedTime`).
`planBuild(siteMap, previous, { externals })` treats a changed external like a changed
`site.config` (full rebuild).
