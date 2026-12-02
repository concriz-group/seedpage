# Contract: Site Folder and site.config Format

This is what site admins see in Drive; the README links here once implemented.

## Site folder

```text
<site>/
  conf/                 shared with admins only
    site.config         Google Sheet
    layouts/            layout Sheets
    templates/          template Docs
    components/         component definitions (optional)
  content/              shared with editors (its sharing decides Preview / Publish)
    pages/              page Docs; subfolders become URL segments
    drafts/             optional, draft builds
    fragments/          header, footer and other fragments
    assets/             images and files, published under /assets/
```

- A site folder with neither `conf/` nor `content/` is read in the flat layout (all items
  at the top) with a warning.
- In the new layout, items left at the top level are ignored with a warning.
- Rights: edit on `content/` → Preview and Publish; read → Preview; none → nothing.

## site.config tabs

Every tab starts with a header row. Column names accept the catalog synonyms (for example
`chave | valor`, `de | para` in Portuguese).

| Tab | Shape | Header | Required | Example row |
|---|---|---|---|---|
| `site` | settings | `key \| value` | — | `name \| Senda` |
| `theme` | settings | `key \| value` | — | `color-primary \| #1F6F3A` |
| `theme-options` | settings | `key \| value` | — | (theme-specific) |
| `grid` | settings | `key \| value` | — | `extends \| bootstrap-5` |
| `breakpoints` | list | `name \| min-width \| container \| gutter` | `name` | `md \| 768px \| 720px \| 24px` |
| `redirects` | list | `from \| to \| status` | `from`, `to` | `/trips \| /adventures/ \| 301` |
| `components` | list | `name \| extends \| variants \| defaults` | `name` | (site component) |
| `messages` | list | `key \| text` | `key`, `text` | `site.search.placeholder \| Search trips` |
| `robots` | list | `line` | `line` | `Disallow: /private/` |

- `key` is reserved in settings tabs: a first row `key | value` is always the header.
- Settings tabs ignore columns after `value`; list tabs keep extra columns.
- Without the header: a settings tab or `robots` is read as before and warns with the row
  to add; a list tab without a required column warns with the column name.

## Template

`npm run config:template -- --out site.config.xlsx` writes every tab above with its
header and example row. Upload it to `conf/` with "Convert uploads" on (or open it with
Google Sheets) and name it `site.config`.
