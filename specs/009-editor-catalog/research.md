# Research: Component Catalog for Editors

## R1. Where a component's description lives

**Decision**: next to the component, in its module, as `editor`:

```js
editor: {
  fields: [{ name: 'image', kind: 'image' }, { name: 'title', kind: 'text', required: true }],
  variants: ['hero', 'featured', 'wide'],
  example: [['image', { image: 'mountain' }], ['title', 'Climbing in New Zealand'], ['link', { link: 'Read more', href: '/adventures/' }]],
}
```

- **Texts are catalog keys**, so each component's texts are written once per language:
  - `component.<name>.purpose`;
  - field labels shared across components (`component.field.<field>`), since `title`,
    `text`, `image`, `link` mean the same everywhere;
  - variant labels shared (`component.variant.<variant>`), with
    `component.<name>.variant.<variant>` overriding when a component means something
    else by it.
- **Cells of the example**: a string is text; `{ image: alt }`, `{ link: text, href }` and
  `{ list: [...] }` are the other kinds the parser knows.
- The registry exposes `editorOf(name)`; `src/components/editor.test.js` enforces it like
  the namespace test.

**Alternatives**:
- A separate catalog file. Rejected: it drifts from the component (constitution II).
- Full field schemas that also validate tables. Rejected for now: components already read
  their tables in their own ways, and the spec does not change that. Fields here document
  them; validation can move onto them later.

## R2. Turning an example into a Doc, once

**Decision**: a pure `src/example-doc.js` turns a component name, variants and example
rows into Docs API JSON: the same shape the real API returns and the parser reads.
- the catalog test builds each example through the real pipeline (FakeDrive + `build`) and
  checks no warning (FR-002);
- the library builds its pages the same way (R5);
- the clipboard table comes from the same rows (R4).

`fixtures/docs-builder.js` stays for tests; `example-doc.js` covers only what examples
need.

## R3. The site catalog

**Decision**: a pure `src/catalog.js`:
`siteCatalog({ themeComponents, siteComponents })` → `[{ name, base, variants, fixed,
defaults, fields, example, purpose }]`.
- Core components come from the registry.
- Derived ones (theme, then `site.config`, the same precedence as the build) take their
  base's fields and example; their first cell is their own name and fixed variants.
- Variants: the base's declared variants. Theme-only variants are not listed; labels for
  them in `theme.json` were left out until a theme needs them (YAGNI).
- A derived component with an unknown base is left out (it is already a warning).

**Service**: `GET /v1/sites/:site/catalog`, allowed to anyone who may Preview (FR-004).
`serve.js` wires a `catalogOf(site)` port: the cached site map from the resolver, the
`site.config` read through `loadConfig`, the theme read through `themes`. Only the site
map is cached (the resolver's); the `site.config` read is one Sheets call per panel
opening, so it is not cached until that proves slow.

## R4. Copy and paste into Docs

**Decision**: Copy writes `text/html` (a `<table>` whose first cell is `name (variants)`)
and `text/plain` (tab-separated rows) with `navigator.clipboard.write`. Google Docs pastes
an HTML table as a table.
- Images become a cell with the field's label in brackets (`[Image]`), for the editor to
  replace; links keep their text and address.
- A pure `extension/catalog-table.js` builds both strings (Node tests).
- **Fallback**: when `clipboard.write` fails, the panel shows the plain text in a
  read-only textarea, selected (FR-006).

**Rejected**: inserting through the Docs API, which needs the `documents` scope (spec
assumptions).

## R5. The library

**Decision**: `npm run library -- --theme <name> --out <dir>` builds an in-memory site:
- one page per component, with each variant's example (via `example-doc.js`);
- an index page listing them;
- a `site.config` naming the theme;
- the pages are built with the normal `build` on a FakeDrive, so the theme, assets and
  link checks are the real ones.

Each component page also shows the table to write and the fields, from the catalog.

**Rejected**: rendering blocks directly without the pipeline. It would duplicate the page
shell and theme loading.

## R6. Toolbar panel

- The model gains a `catalog` state: closed, loading, open with a query, and a copied
  confirmation. `viewOf` filters by name and translated purpose.
- The toolbar renders a search field and the list in the shadow root; the panel takes the
  bar's width and scrolls.
- `extension-bundle` adds the `component.` prefix, so the texts reach the extension.
