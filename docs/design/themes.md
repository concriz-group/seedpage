# Themes: CSS and JavaScript packages for sites

Status: steps 1–3 of section 9 implemented (spec `specs/003-site-chrome-themes/`,
decisions in its `research.md`); consent-gated scripts and external URLs are not. SeedPage
ships `base` (empty: its own stylesheet is the look) and `senda`.

Implementation notes, where they refine this design:
- Theme CSS is wrapped in its layer at publish time, so theme authors write plain CSS.
  `@import` is rejected. `url()` must stay inside the theme and is rewritten to the
  hashed names.
- A `blocks` scope must name a known block. A `templates` scope may name any template,
  because templates belong to sites.
- `navCollapse` in the manifest picks the breakpoint name where the `nav` menu
  collapses.
- Core component scripts (the `nav` toggle) use the same hashed publisher under
  `/assets/core/`, so replacing a theme never breaks a component.
- Option classes are `theme--<option>-<value>` on `<body>`.
- `components` declares derived components (`docs/design/components.md`, level 2).
- `components/<component>.<part>.liquid` files replace one part of a component's markup
  (`docs/design/components.md`, level 4); an extending theme wins over its base.

## 1. What a theme is

A **theme** is a versioned package of front-end code: CSS, JavaScript, fonts and
images, plus default design tokens and a manifest saying what loads where and in which
order. The site's `theme` tab in Drive keeps working: its tokens override the theme's
defaults.

```
themes/agro/
  theme.json            manifest
  css/base.css
  css/product.css
  css/print.css
  js/menu.js
  blocks/cards.css      extra block variants (e.g. `cards (destaque)`)
  fonts/inter.woff2
```

## 2. Where theme code lives: in git, not in Drive

Anyone who can edit the site's Drive folder could put a script on the public site if
JavaScript came from Drive (constitution VI). So:

- **Theme code lives in a git repository and is reviewed like code.** It can be a theme
  shipped with SeedPage (`themes/base`), a folder in the site's repository, or a separate
  repository shared by several sites. It is pinned to a version or commit per environment
  (`environments/<env>.json`), so promoting a theme change is a reviewed version bump
  (`docs/design/environments.md`).
- **Exception (feature 019, owner's decision of 2026-10-13):** admins may add CSS and
  JavaScript files in `conf/resources/` and list where they load in the `resources` tab
  (`docs/design/security.md`, "Code from conf/"). Content editors still cannot add code.
- **Drive chooses and configures, never supplies code.** In `site.config`, `site` tab:
  `theme | agro` picks an installed theme. The `theme` tab sets tokens. Theme options,
  declared in the manifest as enums such as `header | compact, wide`, become body classes.
  A page or template can only **reference entries the manifest declares**, by id, never
  a URL or a file.
- **Decision:** CSS from Drive. CSS can also leak data and spoof the interface, so there is
  still no site-wide stylesheet from Drive. Since feature 017, a component stylesheet
  `conf/components/<name>.css` (admins only) is accepted when every selector starts with
  `.<name>` and nothing loads a resource (no `@import`, `url(`, `expression(`, escapes);
  otherwise the file is left out with a warning. It goes into the `site` layer.
  Rejected: rewriting selectors to add the scope, which hides mistakes instead of
  reporting them.

## 3. Manifest

```json
{
  "name": "agro",
  "version": "1.2.0",
  "extends": "base",
  "tokens": { "color-primary": "#1F6F3A", "font-body": "Inter, system-ui, sans-serif" },
  "options": { "header": ["compact", "wide"] },
  "fonts": [{ "id": "inter", "src": "fonts/inter.woff2", "preload": true }],
  "styles": [
    { "id": "base", "src": "css/base.css" },
    { "id": "product", "src": "css/product.css", "templates": ["product"] },
    { "id": "print", "src": "css/print.css", "media": "print" },
    { "id": "gallery-lightbox", "src": "css/lightbox.css", "optional": true }
  ],
  "scripts": [
    { "id": "menu", "src": "js/menu.js", "position": "body-end" },
    { "id": "lightbox", "src": "js/lightbox.js", "blocks": ["gallery"] },
    { "id": "maps", "src": "js/maps.js", "optional": true, "consent": "marketing" }
  ],
  "blocks": { "cards": { "css": "blocks/cards.css" } }
}
```

## 4. Scope: what loads on which page

| Scope | Declared by | Loads on |
|---|---|---|
| global | manifest entry without conditions | every page |
| template | `"templates": [...]` | pages using those templates |
| block | `"blocks": [...]` or the `blocks` map | pages that use the block, including inside fragments (like `search` today) |
| page / template opt-in | `"optional": true` in the manifest, enabled by a page's or template's `metadata` (`styles \| gallery-lightbox`, `scripts \| maps`) | only those pages |
| consent | `"consent": "analytics" \| "marketing"` | after the visitor grants it (consent banner, `docs/design/metadata.md`) |

Unknown ids in a page's metadata are warnings. Pages never load what the build did not
select, so each page ships only what it uses.

## 5. Load order

**CSS: cascade layers, so order is explicit and does not depend on file order.**

```css
@layer core.base, core.grid, core.blocks, theme.base, theme.templates, theme.blocks, site;
```

- SeedPage floor (reset, accessibility, grid, block CSS) sits in the lowest layers. Theme
  CSS always wins over SeedPage without `!important` or selector wars.
- Site tokens from Drive (`theme` tab) are custom properties in the `site` layer: the
  last word on values.
- Within a layer, the manifest order is the order. `extends` puts the parent theme's
  entries first.
- `media` (e.g. `print`) is passed to `<link media>`.

**JavaScript: deferred by default, in manifest order.**

- Every script is `type="module"` (deferred, runs in document order) unless the manifest
  says `"load": "async"`. No blocking scripts in `<head>`.
- Dependencies are expressed with ES module `import`s, not ordering tricks.
- `position`: `head` (still deferred) or `body-end`.
- Fonts and critical CSS can be preloaded (`"preload": true`); other resources
  can set `fetchpriority`. The shipped themes preload no font (feature 049): on a phone
  a preloaded font shares the bandwidth with the page's main image and delays it, and
  the text shows at once in the fallback font. Their fonts use `font-display: optional`: a
  font that arrives late is used from the next page on instead of swapped in, so it never
  moves the page (a swap measured 0.1 of layout shift on the menu starter).
- So the first page and the next look alike, the build gives each font a theme declares a
  fallback face, `"<family> Fallback"`: a local Arial (Times New Roman when the theme's
  stack for it ends in `serif`) with `size-adjust` and the ascent, descent and line-gap
  overrides measured from the font file itself (`src/font-metrics.js`,
  `src/font-fallbacks.js`). The font tokens get it right after the family. Each style the
  theme declares (upright, italic) gets a regular face (weights up to 549, the local
  regular) and a bold one (550 and up, the local bold), so the browser never thickens the
  regular itself. A variable font is measured where its text is, not at its default
  instance (Fraunces' is black at 9px): a body font at 400 (700 for bold) and an optical
  size of 16px; a heading font (named only by a heading token) at the weight the theme
  gives `h1` (else 700) and 40px. A font's capitals and small letters are not in Arial's
  proportion, so the capitals A to Z get faces of their own (`unicode-range`), sized to
  the font's capitals: text set in capitals takes the font's room too. A capital is never
  sized below 92% of the small letters' scale, so it still reads as one in mixed text.
  What stays off: very large headings of a font with an optical size axis (the menu
  starter's poster title, measured at 40px, drawn at up to 96).

## 6. Build output

- Theme files are copied to `/assets/theme/<name>/<file>-<hash>.<ext>`: immutable caching
  (`docs/design/delivery.md`) and stable names across builds.
- `<link>` and `<script>` tags carry **Subresource Integrity** (`integrity`).
- Everything is self-hosted, so the CSP stays `script-src 'self'`. An external URL (a CDN
  stylesheet, a framework such as Bootstrap) is allowed **only in the manifest**, which
  is reviewed code. It requires an SRI hash and adds its origin to the CSP. This is also
  how the future "grid adapter" for CSS frameworks would load framework CSS
  (`docs/design/layouts.md`).
- No bundler at first. Separate files over HTTP/2 are fine at this size. Minification or
  concatenation can come later, behind the same manifest.
- The build validates the manifest: missing files, duplicate ids, unknown templates or
  blocks, external URLs without SRI. These are configuration errors, so the build fails
  fast (constitution: configuration errors fail, content problems warn).

## 7. Child themes and sharing

`extends` makes a theme inherit another theme's tokens, options and entries. A child can
add entries or replace one by reusing its id. Several sites can share a theme repository
and differ only in Drive tokens and options. SeedPage ships `base`, a neutral theme that is
today's stylesheet.

**Theme repositories (feature 020).** A company keeps its "commons" (components, styles,
scripts, tokens) in its own git repository and pins it by version in the sites file:

```json
{ "themes": [{ "git": "https://github.com/acme/cms-commons.git", "ref": "v1.2.0" }],
  "sites": [{ "name": "shop", "root": "<folderId>", "themes": [{ "path": "../shop-theme" }] }] }
```

- Top-level `themes` apply to every site; a site's own come after them.
- A repository is cloned once per address and version into a cache: next to the sites
  file for `build-all`, or in the service workspace.
- Each folder of a repository holding a `theme.json` is a theme. The site's theme
  `"extends": "acme-commons"`, which `"extends": "base"`.
- SeedPage's own themes are looked up first, so a repository cannot replace `base`.
- Only the sites file names sources, never Drive: they are code (`docs/design/security.md`).

## 8. Modules (when implemented)

| Module | Responsibility |
|---|---|
| `theme-manifest` | parse and validate a manifest, resolve `extends` |
| `theme-assets` | select entries per page (global, template, blocks, opt-in, consent) |
| `theme-output` | hashed file names, SRI, `<link>`/`<script>` tags in layer and manifest order |
| `themes` (adapter) | reads theme folders from disk or a pinned checkout |

`styles.js` moves its CSS into the `cms.*` layers. `render` receives the selected tags.

## 9. Suggested order

1. Manifest with global styles and scripts, hashed output, SRI, cascade layers; `base`
   theme = today's stylesheet.
2. Template and block scopes; page/template opt-in.
3. `extends`, options, fonts and preload.
4. Consent-gated scripts (with the consent banner) and external URLs with SRI and CSP.
