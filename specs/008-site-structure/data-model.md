# Data Model

## Site folder layout

| Field | Meaning |
|---|---|
| `layout` | `new` when the site folder has `conf/` or `content/`, else `flat` |
| `areas` | item → area: `site.config`, `layouts`, `templates`, `components` → `conf`; `pages`, `drafts`, `fragments`, `assets` → `content` |

## Site map (additions)

The site map returned by `discover` is unchanged except for:

| Field | Meaning |
|---|---|
| `rightsFolderId` | folder whose Drive sharing decides publishing rights: `content/` in the new layout, the site folder in the flat one |
| `warnings` | may now include `flat_site_layout`, `misplaced_item` |

Page paths, asset paths, `byId` and every other field are identical in both layouts.

## Tab definition

| Field | Meaning |
|---|---|
| `name` | tab name in `site.config` (`site`, `redirects`, …) |
| `shape` | `settings`, `list`, or `lines` (`robots`, a single `line` column) |
| `columns` | canonical header: `['key', 'value']` for settings; column names for lists |
| `required` | list columns that must be in the header |
| `example` | one example row, used by the template |

`readTab(name, rows)` → `{ value, warnings }`:
- settings: `value` is `{ key: value }`;
- list: `value` is `[{ column: cell }]` (as `sheetToObjects` today);
- `robots`: `value` is `[line]`.

## Warnings (new)

| Code | Params | When |
|---|---|---|
| `flat_site_layout` | — | site folder has neither `conf/` nor `content/` |
| `misplaced_item` | `name`, `area` | new layout, an item left at the top level (ignored) |
| `missing_tab_header` | `tab`, `header` | settings tab or `robots` without its header row; `header` is the row to add (`key \| value`) |
| `missing_tab_column` | `tab`, `column` | list tab header without a required column |

Each has an `editor.warning.<code>` text in every catalog. Tab warnings carry the
`site.config` file link like other configuration warnings.
