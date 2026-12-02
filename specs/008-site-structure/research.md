# Research: Site Structure in Drive and a Consistent site.config

## R1. Telling the two layouts apart

**Decision**: `discover` lists the site folder once. If it has a `conf` or a `content`
folder (matched with the same `slugify` used for every folder name), the site is in the new
layout: configuration items are read from `conf/`, content items from `content/`.
Otherwise it is the flat layout, read exactly as today, plus one `flat_site_layout` warning.

- **Configuration items**: the `site.config` Sheet, `layouts/`, `templates/`, `components/`.
- **Content items**: `pages/` (or `drafts/` for draft builds), `fragments/`, `assets/`.
- The split is one table in `discover.js` (item → area), the only place that knows it.
- In the new layout, any of those items left at the top level is ignored with one
  `misplaced_item` warning naming it and the area it belongs to.
- The site map and every page and asset address are the same in both layouts, so nothing
  after discovery changes and SC-001 is a golden comparison.

**Alternatives**:
- A `layout` key in `site.config`. Rejected: `site.config` itself moves, so discovery must
  decide before reading it.
- Reading both places and merging. Rejected: two sources for one item, and the editor
  cannot tell which one is used.
- Dropping the flat layout. Rejected by the spec: existing sites must keep building.

## R2. Which folder decides publishing rights

**Decision**: the site map gets `rightsFolderId`: the `content` folder in the new layout,
the site folder in the flat one. The build service asks for it through a new port,
`rightsFolderOf(site)`, instead of reading `site.root`. `serve.js` creates one site
resolver, shares it between the HTTP API and the build service, and the resolver answers
`rightsFolderOf` from the same cached site map it already keeps for page resolution.

- Rights are still read with the editor's own token (`capability.js` is unchanged).
- A failed discovery fails the request as `drive_unavailable`, like a failed rights read
  today; the resolver already drops failed entries from its cache.

**Alternatives**:
- A `rights_folder` field in the sites file. Rejected: a second place to keep in sync with
  Drive, and it breaks silently when an admin moves folders.
- Checking `pages/` instead of `content/`. Rejected: editors are shared on `content/`; the
  pages folder would work only through inheritance and breaks for drafts.

## R3. One definition per site.config tab

**Decision**: a new pure module, `config-tabs.js`, defines every tab once:

| Tab | Shape | Header (canonical) | Required |
|---|---|---|---|
| `site` | settings | `key \| value` | — |
| `theme` | settings | `key \| value` | — |
| `theme-options` | settings | `key \| value` | — |
| `grid` | settings | `key \| value` | — |
| `breakpoints` | list | `name \| min-width \| container \| gutter` | `name` |
| `redirects` | list | `from \| to \| status` | `from`, `to` |
| `components` | list | `name \| extends \| variants \| defaults` | `name` |
| `messages` | list | `key \| text` | `key`, `text` |
| `robots` | list | `line` | `line` |

It exports the definitions (with one example row each) and `readTab(name, rows)` →
`{ value, warnings }`. `site-config.js` keeps reading the Sheet and calls `readTab` for each
tab, so `loadConfig` returns `{ ...config, warnings }`, and the pipeline adds them to the
site warnings with the `site.config` file link, like the other configuration warnings.

- **Settings header**: the first row is a header when its first two cells are the
  canonical words or their catalog synonyms (`keywords.key`, `keywords.value`), case and
  spaces ignored. Without it every row is a setting (today's reading) plus
  `missing_tab_header { tab, header }`.
- **List header**: list tabs already have headers; a required column missing from the
  header (canonical name or synonym, through `config-keywords`) raises
  `missing_tab_column { tab, column }`. Column matching stays in `config-keywords`, the one
  place that knows synonyms.
- **`robots`**: the only list tab that had no header. A first row that is not `line` (or a
  synonym) means the old shape: every row is a line, plus `missing_tab_header`.
- `sheetToPairs` and `sheetToObjects` stay as the low-level row readers; layout Sheets keep
  using `sheetToObjects` directly. Layout Sheets are not `site.config` tabs and are out of
  scope.

**Alternatives**:
- Detecting the shape from the content. Rejected: the reason for the feature is that
  shapes cannot be told apart reliably.
- Making the header mandatory now. Rejected by the spec: migration period with warnings.

## R4. The template file

**Decision**: `npm run config:template` writes `site.config.xlsx` from the tab definitions
(every tab, its canonical header, one example row). Google Drive converts an uploaded
`.xlsx` into a Sheet with the same tabs.

- **Writer**: a small pure `xlsx.js` (workbook of string cells → bytes): a stored
  (uncompressed) zip with the five minimal parts, inline strings, and a 10-line CRC-32.
  About 120 lines, no dependency.
- **Entrypoint**: `src/config-template.js`, thin: parse `--out`, call the writer, save.

**Alternatives**:
- A dependency (`exceljs`, `xlsx`). Rejected: large for one write-only use (constitution
  III).
- One CSV per tab. Rejected: Sheets imports one CSV as one tab, so the admin would rebuild
  the tabs by hand.
- The CMS creating the Sheet in Drive. Rejected: the builder is read-only (constitution VI).
- A public template Sheet to copy. Good for onboarding later, but kept by hand it drifts;
  it can be made from this file.

## R5. Migration of existing sites

- **Fake demo site**: moves to the new layout and headers on every tab; a helper keeps a
  flat variant of the same files for the golden test (SC-001) and the flat-layout tests.
- **Senda in Drive**: the admin creates `conf/` and `content/` and moves the items. Moving
  keeps file IDs, so Doc links, the build state and the publishing toolbar keep working.
  Done with the Drive connector after the user confirms, or by hand.
- **Incremental builds**: the site map is identical, so the first build after a move
  rebuilds nothing except what the warnings change (none for pages).
