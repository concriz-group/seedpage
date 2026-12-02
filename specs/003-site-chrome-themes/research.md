# Research: Site Chrome and Themes

## R0. Baseline

- `render.js` (398 lines) holds the page shell, regions and every block renderer. It must be
  split before it grows (constitution I: files around 300 lines).
- `renderPage` already renders `header`/`footer` regions outside `.page-grid`, but nothing
  creates them: the plan's `site.config` `nav`/`footer` keys were never implemented.
- `styles.css` is one generated file: tokens, `BASE`, `LAYOUT`, grid, used blocks.
- The search script is inline in the page. It stays inline in this feature; moving it to a
  file belongs to the CSP work (`docs/design/delivery.md`).
- Docs images become hashed WebP files through `assets.js`. Files in `/assets` are reachable
  through `createFetchBytes` by file ID.

## R1. Header and footer reuse fragment resolution

Decision: before templates apply, the pipeline adds a `header` region and a `footer` region
to the page tree, each holding one `fragment` block that points at the configured fragment.
`resolveFragments`, `resolveLinks`, the image pipeline and `fragmentRefs` then handle them
like any fragment. Dependency tracking (FR-003) comes for free, because every page lists
the header and footer IDs in its `deps`.

- Value lookup: a `site.config` cell is read as text. It is a fragment name
  (`siteMap.fragments[slug]`) or a Drive URL (`fileIdFromUrl`). Sheets' values API returns
  displayed text, so a URL must be written as text, not as a chip.
- Precedence, in `chrome.js`: the page's own `header`/`footer` region, then the template's
  `templateMetadata.header`/`footer` (a name, a link, or `none`), then `site.config`.
- A name or link that does not resolve produces one site-level warning,
  `missing_chrome_fragment`, and no region. This avoids one `missing_fragment` per page.

Alternative rejected: rendering the header separately, once, and pasting the HTML into
every page. The `nav` block marks the current page, so the header depends on the page, and
a parallel render path would duplicate fragment logic.

## R2. Logo

`site.config` `logo` names an asset (`siteMap.assets` key, e.g. `logo` or `brand/logo`) or
holds a Drive link to it. The pipeline turns it into an image cell, so the logo is resized,
hashed and published like Docs images. It renders as the first child of the header region:
`<a class="site-logo" href="/">` with the image, and the site name as its alt text. When
there is no logo, the link holds the site name as text. SVG logos are out of scope:
`sharp` rasterizes them, and serving SVG safely needs sanitizing (`security.md`).
Warning: `invalid_logo`.

## R3. `nav` block contract

- Doc table `nav` with one cell holding a list of links. Indented list items (Docs
  `bullet.nestingLevel` 1) are submenu entries. Paragraphs that are not bulleted count as
  level 0, so a plain list of links also works.
- `parse-doc` gains a generic `cellList(cell)` → `[{ level, links: [{ href, fileId, text }],
  text }]`, reusable later by `breadcrumb`, `toc` and `button` lists. Items without a link →
  `nav_item_not_link`; level ≥ 2 is flattened to 1 → `nav_too_deep`.
- Output (component convention, `docs/design/components.md`):
  ```html
  <nav class="nav" aria-label="{site.nav.label}" data-nav>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="nav-1" hidden>{site.nav.menu}</button>
    <ul class="nav__list" id="nav-1">
      <li class="nav__item"><a class="nav__link" href="/magazine/" aria-current="page">Magazine</a>
        <ul class="nav__sublist">…</ul></li>
    </ul>
  </nav>
  ```
- Current page: `href === page.path` gets `aria-current="page"`. Render receives the page
  path in its context.
- Collapse: the button ships with `hidden`, so without scripts the list is always visible.
  The script removes `hidden`, adds `nav--enhanced`, toggles `aria-expanded` and
  `nav--open`, and closes on Escape and on following a link. CSS:
  `@media not all and (min-width: <bp>) { .nav--enhanced:not(.nav--open) .nav__list { display: none } }`,
  and the button shows only in that range.
- Collapse breakpoint: theme manifest `navCollapse`, else `site.config` `nav_collapse`,
  else the smallest breakpoint where any used layout places two regions on one row
  (computed from `placeRegions`), else the second grid breakpoint.
- Visitor texts `site.nav.label` ("Main navigation") and `site.nav.menu` ("Menu") are added
  to every catalog.

## R4. Core component assets use the same publisher as themes

The `nav` script is CMS code, not theme code: a replaced theme must not break the menu. It
lives in `src/components/nav.client.js`. It is published through the same hashed,
integrity-checked path as theme files, under `/assets/cms/`, and loaded only on pages that
use `nav`. One publisher, `theme-output.publishFiles`, serves both. It is block-scoped, like
a theme entry.

## R5. Cascade layers

- `styles.css` starts with
  `@layer cms.base, cms.grid, cms.blocks, theme.base, theme.templates, theme.blocks, site;`.
  The page links it before any theme file, so this first declaration fixes the order.
- `styles.js` wraps its sections: tokens and `BASE`/`LAYOUT` in `cms.base`, grid CSS in
  `cms.grid`, block CSS (including `nav`) in `cms.blocks`. Site tokens from the `theme` tab
  go in `@layer site { :root { … } }`.
- Theme tokens (manifest `tokens`) go in `@layer theme.base { :root { … } }` inside the
  generated `styles.css`, because they are data, not files.
- Theme CSS files are wrapped at publish time: `@layer theme.<scope> { … }`, where the scope
  is `base` for global entries, `templates` and `blocks`. `@import` inside theme CSS is a
  manifest error: it must be top-level and it would bypass hashing.
- Precedence for tokens then follows the spec (site > theme > CMS), because later layers win
  for custom properties as for any declaration.
- Browsers without layer support ignore the `@layer` statements and apply the rules
  unlayered, in source order. That order is the same one, so the fallback degrades
  gracefully.

## R6. Hashing, integrity and URL rewriting

- The name is `<stem>-<sha256 hex 10>.<ext>` under `/assets/theme/<theme>/<dir>/`. The
  integrity value is `sha256-<base64>` of the published bytes, computed after layer
  wrapping and URL rewriting.
- `url(...)` in theme CSS: relative paths resolve against the CSS file's folder and must
  stay inside the theme. They are rewritten to the published hashed path, so referenced
  files (fonts, images) are hashed first. `data:` URLs pass unchanged. Absolute,
  protocol-relative, external or escaping paths are manifest errors.
- Identical bytes give the same name, so they are published once.
- The theme's fingerprint (a hash of all its published names) goes into the incremental
  state as an external stamp (`theme:<name>`). A changed theme forces a full build. This
  reuses `planBuild`'s `externals` from feature 002.

## R7. Theme loading and validation

- Adapter `themes.js`: `loadTheme(name, dir = THEMES_DIR)` reads `theme.json` and every file
  the manifest references, plus the files their CSS references. It returns `{ manifest,
  files: Map<relPath, Buffer> }`. Parent themes are loaded through the same function.
- Pure `theme-manifest.js` validates the manifest and resolves `extends`, given the loaded
  themes. Errors are a `ThemeError` with a `code` and params, which the CLI translates
  (`cli.theme.<code>`), so operator messages stay localized. Error codes:
  - `unknown_theme`
  - `invalid_manifest`
  - `missing_file`
  - `file_outside_theme`
  - `external_reference`
  - `duplicate_id`
  - `unknown_block`
  - `extends_cycle`
  - `css_import`
- Scope validation: unknown **blocks** are errors, because the block registry is known.
  **Templates** belong to sites, so a theme may target templates a given site lacks. That is
  not an error, and the spec's FR-014 is narrowed to blocks.
- `base` is a real, empty theme (`themes/base/theme.json`, no entries). The CMS stylesheet
  is today's look, so selecting nothing and selecting `base` are identical.

## R8. Per-page selection

`theme-assets.selectEntries(theme, { template, blocks, optional })` returns ordered style,
script and font entries:
- global entries;
- `templates` entries containing the page's template;
- `blocks` entries intersecting the page's block types (`collectBlockTypes`, which already
  walks fragments, and now the header and footer);
- `optional` entries named in the page's or the template's `metadata` `styles`/`scripts`.

Names that match no optional entry warn with `unknown_theme_entry`. Order follows the
manifest, parent first. Tags:
- styles: `<link rel="stylesheet" href integrity>` in `<head>`, after `styles.css`;
- scripts: `<script type="module" src integrity>` by default, or `async`;
  `position: head | body-end`;
- preloads: `<link rel="preload" as="font" type="font/woff2" crossorigin href integrity>`
  for fonts with `preload`, and `as="style"` for preloaded styles.

## R9. Theme options

The manifest has `options: { header: ["compact", "wide"] }` and `defaults: { header:
"compact" }`. The `theme-options` tab (key | value) is slugified and validated. Each value
becomes a body class `theme--<option>-<value>`. Unknown keys or values produce
`unknown_theme_option` and fall back to the default.

## R10. Senda fonts

Source Sans Pro (now published as "Source Sans 3") and Asar are under the SIL Open Font
License. The woff2 files (latin subset, weights 400, 600 and 700 for Source Sans; 400 for
Asar) and `OFL.txt` are taken from the `@fontsource` packages with `npm pack`, at
development time only, and committed under `themes/senda/fonts/`. They are not a runtime
dependency. `font-display: swap`. Only the two most used faces are preloaded.

## R11. Where the Senda header and footer content come from

The header and footer are fragment Docs in the Senda Drive folder:
- the header holds the `nav` block (Magazine, Adventures, FAQs, About us);
- the footer holds a `nav` with the same links, a "Follow us" paragraph with social links,
  and fine print.

The `senda` theme styles `.region-header`, `.region-footer`, `.nav`, `.site-logo` and the
social link list (icons from theme SVG files used as CSS masks). The sticky header and its
scroll shadow are CSS: `position: sticky` plus a scroll-driven shadow where supported, with
no script.

## R12. Module boundaries

| Module | Kind | Responsibility |
|---|---|---|
| `render-blocks.js` | pure | block renderers moved out of `render.js` (refactor first) |
| `components/nav.js` | pure | nav render and CSS; `nav.client.js` is the browser script |
| `chrome.js` | pure | which header, footer and logo a page gets |
| `themes.js` | adapter | reads theme folders |
| `theme-manifest.js` | pure | validation, `extends`, options, `ThemeError` |
| `theme-assets.js` | pure | per-page entry selection, tags |
| `theme-output.js` | pure | layer wrapping, URL rewriting, hashing, integrity, published files |
| `parse-doc.js` | pure | `cellList` |
| `styles.js` | pure | layers, theme tokens, nav CSS |
| `pipeline.js` | orchestrator | wiring |
| `cache.js` | pure | unchanged (externals reused) |
