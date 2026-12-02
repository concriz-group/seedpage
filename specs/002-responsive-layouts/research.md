# Research: Responsive Layouts

Findings from reading the current code, and the decisions taken for each open point.

## R0. Current behavior (baseline for SC-001)

- `styles.js` `LAYOUT`: `.layout-two-column .page-grid` becomes `2fr 1fr` at `52rem`; the
  layout CSS from `layoutCss()` only reads two `n/d` fractions and is emitted for **the
  first layout the build meets** (`stylesheetLayout`), so a second layout gets no CSS.
- `render.js`: `.page-grid` wraps body regions **only when a `sidebar` region exists**;
  `main` is capped at `--max-width` (68rem) and centered; other sections are full-bleed
  with inline padding.
- `hero` block switches to two columns at a fixed `46rem` viewport width.
- **Defect found**: regions get their name as class (`<section class="hero">`), the same
  class as the `hero` block. At ≥46rem the region itself becomes a 2-column grid and the
  hero block inside it is squeezed into half the width. Visible on the demo page
  `/produtos/racao-premium/`.
- Templates: `parseDoc` skips `template-metadata`; `pipeline.getTemplate` reads the layout
  from the template's `metadata` table. The demo template has the layout in both.

Decision: fix the class collision (regions get `region region-<name>`) and the
"first layout only" stylesheet in their own commits before the feature (constitution,
Governance: violations fixed first). SC-001 is measured after those fixes.

## R1. Grid model in CSS

Decision: one "full-bleed" grid per page with named lines:

```
[full-start] minmax(0, 1fr) [content-start] N × minmax(0, container/N) [content-end] minmax(0, 1fr) [full-end]
```

- `full` → `grid-column: full-start / full-end` (edge to edge, today's sections).
- a span of `n` → explicit lines inside the content tracks.
- Column starts are computed **at build time** by packing regions left to right in their
  (possibly reordered) order per breakpoint; a region that does not fit starts a new row.
  Explicit lines make the result deterministic and testable as text.
- Gutter is inline padding of half the gutter on each spanned region (Bootstrap's model),
  so full-bleed regions keep no outer gap and the content edge stays aligned.
- `--grid-container` and `--grid-gutter` are custom properties redefined inside each
  breakpoint's `@media` block; the media conditions themselves are literal values.

Rationale: reproduces today's arrangement (full-bleed hero + capped `main`) with one
mechanism, works for any column count, needs no wrapper elements per row.

Alternatives rejected: `grid-column: span n` with auto-placement (cannot be confined to
the content tracks); one container wrapper per row (needs row markup the Doc does not
have); flexbox columns (no row/column alignment across regions).

## R2. Breakpoints in `@media`

Custom properties cannot appear in media conditions, so breakpoint widths are written
literally, mobile-first, with `min-width`. Values keep the unit the editor wrote.
Ordering and duplicate detection convert to px: `px` 1, `rem`/`em` 16 (browser default;
in media queries both are relative to the initial font size, not the page), `pt` 4/3,
`pc` 16, `in` 96, `cm` 96/2.54, `mm` 96/25.4, `Q` 96/101.6.

Decision: accept those units and unitless `0`. Reject `%`, `vw`, `ch`, `ex` and others:
viewport and character units have no stable meaning in a breakpoint or no defined
conversion for ordering. The spec's FR-009 is narrowed to this list.

## R3. Blocks follow their region: container queries

Each region gets `container-type: inline-size`. Block rules that depended on the viewport
(`hero` at 46rem) become `@container (min-width: …)`. Blocks already using
`auto-fit`/`minmax` (`cards`, `columns`, `gallery`) need no change: they already react to
their own width. Container queries are supported by every evergreen browser since 2023;
without support the block keeps its stacked (mobile) arrangement, which is acceptable.

## R4. Presets

| Preset | Breakpoints (min-width / container) | Columns | Gutter |
|---|---|---|---|
| `default` | `sm 0` / –, `md 52rem` / – | 12 | – |
| `bootstrap-5` | `xs 0`, `sm 576px/540px`, `md 768px/720px`, `lg 992px/960px`, `xl 1200px/1140px`, `xxl 1400px/1320px` | 12 | `1.5rem` |
| `tailwind-4` | `base 0`, `sm 40rem`, `md 48rem`, `lg 64rem`, `xl 80rem`, `2xl 96rem` (container = breakpoint) | 12 | `1rem` |

`default` leaves container and gutter empty, which falls back to the theme tokens
`--max-width` and `--space-lg`: exactly today's values, and the theme stays the single
place where those tokens are set. Tailwind has no gutter or column default; 12 and `1rem`
(`gap-4`) are the conventional choices. Only values are adopted, never framework CSS.

Presets live in `presets/grid/<name>.json`, loaded by an adapter like `locales/`. A test
validates every shipped preset with the same validator as site input and requires zero
warnings and no `extends` cycles.

## R5. `extends` and shared Sheets

`extends` holds a preset name or a Drive link. Links are parsed by the existing
`fileIdFromUrl` (extended to `spreadsheets/d/<id>`, one URL rule). A linked Sheet uses the
same `grid` and `breakpoints` tabs. Resolution loads the chain through an injected
`loadSheet`, with a visited set (cycle → warning) and a depth limit of 5.

Change detection: a shared Sheet lives outside the site folder, so `discover` does not see
it. Its `modifiedTime` is read with a new `drive.getFileMeta(fileId)` and passed to
`planBuild` as an external dependency; a changed stamp forces a full rebuild, like
`site.config`. The fake Drive mirrors the real API (native Sheets: no `md5Checksum`).

## R6. Layout widths

Accepted cell values: integer `1..columns`, `full`, `hidden`, or a fraction `n/d`
(converted to `round(n/d × columns)`, minimum 1). The old `width` column maps to the first
breakpoint with a non-zero minimum width; below it regions stack (today's behavior). A
region not listed in the layout spans the content tracks; `main` cannot be `hidden`.
Visual order (`order-<bp>`) only changes CSS `order`; DOM order (reading order) stays the
layout order.

The hard-coded `2fr 1fr` for a layout named `two-column` without widths is dropped: it is
the only name-based rule and no known layout relies on it (the demo declares `8/12`,
`4/12`).

## R7. Built-in layout and template layout source

A built-in `single-column` layout (`hero` full, `main` content, required) is used when no
layout resolves. A site layout with the same name wins (lookup is site first).
`parseDoc` returns `templateMetadata`; the template's layout is read only from there. A
`layout` key in a template's `metadata` table yields `template_layout_in_metadata`.

## R8. Warning links for Sheets

`report.formatReport` builds `docs.google.com/document/d/<id>` links, which are wrong for
Sheets. Warnings about Sheets carry `fileType: 'sheet'`, and one `fileUrl(id, fileType)`
builds the link; `fileType` is excluded from the displayed fields.

## R9. New warning codes

`invalid_grid_value`, `unknown_grid_preset`, `grid_extends_cycle`,
`grid_source_unavailable`, `duplicate_breakpoint`, `unreachable_breakpoint`,
`unknown_breakpoint`, `invalid_layout_width`, `main_region_hidden`,
`template_layout_in_metadata`. Each gets `editor.warning.<code>` in `en` and `pt-BR`.

## R10. Module boundaries

`pipeline.js` is at 310 lines. Config loading (`loadConfig`, `sheetToPairs`,
`sheetToObjects`) moves to `site-config.js` before grid wiring is added, so the pipeline
stays an orchestrator.
