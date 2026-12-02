# Contract: editor-facing grid and layout configuration

## `site.config` → `grid` tab (key | value, optional)

| Key | Example | Effect |
|---|---|---|
| `extends` | `bootstrap-5` or a Drive link to a Sheet | base grid; default `default` |
| `columns` | `12` | column count, 1–24 |
| `gutter` | `1.5rem` | default gutter |
| `container` | `1140px` | default container max width |

## `site.config` → `breakpoints` tab (optional)

Header: `name | min-width | container | gutter`. A row with an existing name overrides its
non-empty cells; a new name adds a breakpoint.

```
name | min-width | container | gutter
md   | 800px     |           |
xxl  | 1600px    | 1520px    |
```

## Shared grid Sheet

Any Sheet with the same `grid` and `breakpoints` tabs, readable by the builder identity.
Referenced from `extends` by link; it may itself `extends` a preset or another Sheet.

## Layout Sheet (`/layouts/<name>`)

```
region  | order | tag     | required | width-sm | width-md | width-lg | order-sm
hero    | 1     | section | no       | full     |          |          |
main    | 2     | main    | yes      | 12       | 8        | 9        |
sidebar | 3     | aside   | no       | hidden   | 4        | 3        |
```

- Values: `1..columns`, `full`, `hidden`, `n/d`. Empty = inherit from the smaller breakpoint.
- Legacy `width` (`8/12`, `full`) keeps working: it applies from the first breakpoint
  above zero.
- Without any layout: built-in `single-column` (`hero` full, `main` content).

## Template Doc

The layout is set only in the `template-metadata` table (`layout | two-column` or a link).
A `layout` row in the template's `metadata` table is ignored with a warning.

## Warnings (all with a link to the Sheet or Doc to fix)

| Code | Fields |
|---|---|
| `invalid_grid_value` | `source`, `field`, `value` |
| `unknown_grid_preset` | `name` |
| `grid_extends_cycle` | `chain` |
| `grid_source_unavailable` | `source` |
| `duplicate_breakpoint` | `name` |
| `unreachable_breakpoint` | `name`, `minWidth` |
| `unknown_breakpoint` | `layout`, `column` |
| `invalid_layout_width` | `layout`, `region`, `value` |
| `main_region_hidden` | `layout`, `breakpoint` |
| `template_layout_in_metadata` | `template` |
