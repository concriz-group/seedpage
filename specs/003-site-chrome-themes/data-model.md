# Data Model: Site Chrome and Themes

## Site configuration additions (`site.config`)

| Tab | Key | Value | Effect |
|---|---|---|---|
| `site` | `header` | fragment name or Drive link | header of every page |
| `site` | `footer` | fragment name or Drive link | footer of every page |
| `site` | `logo` | asset name or Drive link | logo in the header, linked home |
| `site` | `theme` | installed theme name | default `base` |
| `site` | `nav_collapse` | breakpoint name | overrides the computed collapse breakpoint |
| `theme` | token | value | site token overrides (existing), now in layer `site` |
| `theme-options` (new) | option | value | theme option, validated against the manifest |

## Template additions (`template-metadata`)

| Key | Value |
|---|---|
| `header`, `footer` | fragment name, Drive link, or `none` |

## Page and template metadata additions (`metadata`)

| Key | Value |
|---|---|
| `styles`, `scripts` | comma-separated optional entry ids |

## Chrome (per page, resolved)

```js
{ header: fileId | null, footer: fileId | null, logo: imageCell | null, warnings: [] }
```

Precedence: the page's own region, then the template, then `site.config`. `none` means
null.

## Navigation item (from `cellList`)

```js
{ level: 0 | 1, text, links: [{ href, fileId, text }] }
```

The first link is the item's target. Level ≥ 2 is clamped to 1 with `nav_too_deep`. An
item without a link is skipped with `nav_item_not_link`.

## Theme manifest (`themes/<name>/theme.json`)

| Field | Type | Rules |
|---|---|---|
| `name` | string | equals the folder name |
| `version` | semver string | informational, recorded in build state |
| `extends` | theme name | optional; resolved first; cycles are errors |
| `tokens` | map | CSS custom property values (no `--`) |
| `options` | map option → allowed values | slug values |
| `defaults` | map option → value | must be allowed |
| `navCollapse` | breakpoint name | optional |
| `fonts[]` | `{ id, src, preload? }` | `src` is a `.woff2` inside the theme |
| `styles[]` | entry | see Entry |
| `scripts[]` | entry | see Entry, plus `load` and `position` |

### Entry

| Field | Values | Default |
|---|---|---|
| `id` | slug, unique among styles and among scripts after `extends` | required |
| `src` | relative path inside the theme | required |
| scope | exactly one of: none (global), `templates: []`, `blocks: []`, `optional: true` | global |
| `media` | media query (styles) | `all` |
| `preload` | boolean (styles) | false |
| `load` | `module`, `async` (scripts) | `module` |
| `position` | `head`, `body-end` (scripts) | `head` |

`blocks` must be known block types. `templates` are free names.

## Published file

```js
{ path: '/assets/theme/senda/css/base-3f9a1c2b7e.css', content: Buffer, integrity: 'sha256-…', binary: true }
```

## Build state

`externals['theme:<name>'] = { md5: <fingerprint> }` for the theme and each parent, so a
theme change forces a full build.

## New warning codes

| Code | Fields |
|---|---|
| `missing_chrome_fragment` | `slot` (header/footer), `value`, `source` (site.config or template name) |
| `invalid_logo` | `value` |
| `nav_item_not_link` | `text` |
| `nav_too_deep` | `text` |
| `unknown_theme_option` | `option`, `value` |
| `unknown_theme_entry` | `id`, `kind` (styles/scripts) |

## Theme errors (fail the build)

`unknown_theme`, `invalid_manifest`, `missing_file`, `file_outside_theme`,
`external_reference`, `duplicate_id`, `unknown_block`, `extends_cycle`, `css_import`,
each with `theme` and details, translated by the CLI (`cli.theme.<code>`).
