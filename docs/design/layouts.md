# Layouts, grid and breakpoints

Status: implemented (spec `specs/002-responsive-layouts/`), except the grid adapter in
section 7. Editor-facing formats: `specs/002-responsive-layouts/contracts/site-config-and-layout.md`.

## 1. Who decides what

| Decision | Where | Module |
|---|---|---|
| Breakpoints, columns, container, gutter | grid preset → shared Sheet → `site.config` (`grid`, `breakpoints` tabs) | `grid`, `grid-presets` |
| Region widths, order and visibility per breakpoint | layout Sheet (`width-<bp>`, `order-<bp>`) | `layouts` |
| Which layout a page type uses | template `template-metadata` → `default_layout` → built-in `single-column` | `pipeline` |
| How a block adapts | block CSS with container queries | `styles` |
| What the grid becomes in CSS | generated stylesheet | `grid-css` |

## 2. Resolution

```
presets/grid/default.json  (only when nothing is extended)
  → extends chain: presets/grid/<name>.json or a Drive link to a grid Sheet (deepest first)
  → site.config `grid` and `breakpoints` tabs
```

- Empty values inherit; breakpoint rows merge by name; new names add breakpoints.
- A preset or Sheet without `extends` is a root: it does not inherit the default's
  breakpoints.
- Chains are cut at a repeated entry or after 5 steps (`grid_extends_cycle`). An unknown
  preset or an unreadable Sheet falls back to the default with a warning.
- Shared Sheets are build dependencies: their `modifiedTime` is recorded in
  `build-state.json`, and a change forces a full rebuild.

Presets ship as data, like locale catalogs: `default` (today's arrangement, container and
gutter from the theme tokens `--max-width` and `--space-lg`), `bootstrap-5`, `tailwind-4`.
Only values are adopted, never framework CSS.

## 3. Units

`px`, `rem`, `em`, `pt`, `pc`, `in`, `cm`, `mm`, `Q`, and `0`. Breakpoints are written into
`@media` exactly as entered: custom properties cannot be used in media conditions.
To order them, `rem` and `em` count as 16px, because in media queries both resolve
against the browser's initial font size. `%`, viewport and character units are rejected.

## 4. The page grid

```
[full-start] 1fr [content-start] N × min(container / N) [content-end] 1fr [full-end]
```

- Body regions (everything except `header`/`footer`) are children of `.page-grid`.
- `full` spans `full-start / full-end` (edge to edge). A number spans that many content
  tracks. A region with no width spans all content tracks.
- Column lines are computed at build time per breakpoint by packing regions left to right
  in visual order; a span that does not fit starts a new row. The CSS uses explicit line
  numbers, so it is deterministic and testable as text.
- Gutter is half the gutter of inline padding on every region (Bootstrap's model).
- Per breakpoint, only changes are emitted: `grid-column`, `order`, and
  `display: none` / `display: block` for `hidden`.
- `order-<bp>` changes only the visual order. Reading and keyboard order stay the
  layout's `order`. Hidden regions are still in the HTML, so hiding is not a way to keep
  content private.
- `main` cannot be hidden.

Legacy `width` column: `full` applies on every screen; fractions (`8/12`) apply from the
first breakpoint above zero, with regions stacked below, as before breakpoints existed.

## 5. Blocks follow their region

Every region is an inline-size container. Block CSS uses `@container`, never `@media`
(enforced by a test), so the same block arranges itself by the room it has: a `hero` in a
3-of-12 sidebar stacks even on a wide screen.

## 6. Defaults for simple sites

`layouts/` and `templates/` folders are optional. Without a layout, pages use the built-in
`single-column` (full-width `hero`, `main` on the content tracks). A site layout with the
same name wins. A template named nowhere (no `template` on the page, no
`default_template`) is not an error.

## 7. Future: grid adapter (not implemented)

Some sites may want a CSS framework's stylesheet and class names (`container`,
`col-md-8`), not just its values. That would be a second adapter behind the same
placements: `css-grid` (current) emits grid lines, and a `bootstrap` adapter would emit
column classes on the region elements and load the framework CSS through a theme manifest
with SRI (`docs/design/themes.md`). Rejected for now (constitution III): presets already
give the same breakpoints and containers at a fraction of the CSS.
