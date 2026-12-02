# Research: Core Components

## R0. Baseline

- Block renderers live in one registry in `render-blocks.js` (about 250 lines). Their CSS
  is a separate map in `styles.js` (`BLOCK_STYLES`), and the class names are ad hoc:
  `hero-media`, `card-body`, `summary`, `answer`, `column`, `search-form`. A link cell
  always renders as `<a class="button">`.
- `list-pages` is filled by `resolveListPages` with titles only. Titles are loaded lazily
  through `loadTitles` in the pipeline, which parses every page once.
- `nav` (feature 003) is the only component in `src/components/`, with markup, CSS and a
  client script, and it is the pattern to follow.

## R1. One module per component, one registry

Decision: `src/components/<name>.js` exports a contract:

```js
{ name, render(block, ctx), css(ctx?) | string, client?: 'carousel.client.js', defaults?: ['action'] }
```

`src/components/index.js` is the registry (`COMPONENTS`, `BLOCK_TYPES`) used by
`render-blocks` (dispatch), `styles` (CSS of used components) and `theme-manifest` (known
blocks), and by `cms-assets` for the client scripts.

Existing blocks move one by one into modules as pure refactors, with no markup change.
The naming convention is a separate step per component (R8). `render-blocks.js` keeps only
the dispatch, the fallback for unknown blocks, and `fragment`.

Rejected: keeping a growing `render-blocks.js` with a parallel CSS map. That is two places
per component and has no single contract to test.

## R2. Atoms

`src/components/atoms.js` (pure) holds `image(cell, cls)`, `heading(level, html, cls)`,
`button(link, variants)` and `rich(cell)`. `cellHtml` becomes a thin dispatch over the
atoms. Composites (teaser, cards, hero, carousel slides, list cards) call the atoms, so a
button looks and behaves the same everywhere (FR-002). Atom classes (`button`,
`button--primary`, `title`) are allowed inside any component by the namespace test.

## R3. Page summaries

`src/page-summary.js` (pure): `summarize(tree, page)` returns `{ fileId, path, title,
description, image, date }`.
- `image` is metadata `image` (an asset link becomes an image cell), else the first image
  of the Doc.
- `date` is metadata `published` (ISO), else Drive `modifiedTime`.

The pipeline replaces `loadTitles` with a lazy `loadSummaries()`. It runs only when a page
uses `list-pages`, `teaser` with a link, or `breadcrumb`. Summaries also feed today's list
titles.

Images taken from another page are ordinary image cells, so the image pipeline downloads,
converts and dedupes them as usual. Dependencies:
- listed pages are already deps of the lister;
- a teaser's linked page and the index pages a breadcrumb uses are added to `deps`.

## R4. Teaser

Contract (rows, each optional, order free; classified by content):

| Row | Content | Becomes |
|---|---|---|
| image cell | an image | `teaser__image` |
| `pretitle \| …` | text | `teaser__pretitle` |
| `title \| …` or the first heading/bold line | text | `teaser__title` (h3, or h2 in `hero`) |
| text cell | rich text | `teaser__text` |
| link cells | links | `teaser__actions` (first one is primary) |

Keyed rows (`pretitle`, `title`, `text`, `image`, `link`) make editing unambiguous. Unkeyed
cells are classified by kind (image, link, rich text), so a simple 3-cell row like today's
`hero` also works. `resolveTeasers` fills empty fields from the linked page's summary.

Markup: `<div class="teaser teaser--featured featured">`. The image and body sit in
`teaser__media` and `teaser__body`. The primary action is a `button` atom. The whole card
is not a giant link: there is one real link, the action, and the title also links to the
same target. That keeps screen-reader output clean and the layout simple.

## R5. Carousel and tabs

- **carousel**: `<section class="carousel" aria-roledescription="carousel"
  aria-label="{site.carousel.label}">`.
  - Slides are `<div class="carousel__slide" role="group" aria-roledescription="slide"
    aria-label="{n} of {total}">`, each holding teaser markup. A slide is a teaser.
  - Controls (previous, next, pause, indicators) are rendered `hidden`. The client
    reveals them, shows one slide at a time with `hidden` on the others, and announces
    changes through `aria-live="polite"` when not autoplaying.
  - Autoplay only with the `autoplay` variant. It pauses on hover/focus and when the pause
    button is pressed, and never starts under `prefers-reduced-motion`. The interval is
    7s.
- **tabs**: rows `label | content`. Without JS the output is `<div class="tabs">` with a
  `<h3 class="tabs__label">` and a `<div class="tabs__panel">` per row. The client builds
  the WAI-ARIA tablist from the labels (roving tabindex, arrows, Home/End) and hides the
  inactive panels.
- Both scripts follow `nav.client.js`: CommonJS-testable factory with a fake DOM. They are
  published under `/assets/cms/` with integrity and loaded only where used. The registry
  `client` field drives `cms-assets`.

## R6. list-pages settings and variants

Rows:
- the first row is the folder, as today, or empty for the current folder;
- the next rows are `sort | path|title|date` and `limit | n`.

Invalid values warn with `invalid_list_setting`. The `cards` variant renders `<ul
class="list-pages list-pages--cards">` with items using the image, title (link) and
description atoms. The `teasers` variant renders each item as teaser markup. Without a
variant the markup is today's link list.

## R7. breadcrumb and toc

- **breadcrumb**: `resolveBreadcrumb(tree, page, siteMap, summaries)` builds the trail from
  `/` and each folder prefix to the page:
  - the title of the index page at each level, or the folder name as text when there is no
    index;
  - the current page marked `aria-current="page"`, not linked.

  Nothing renders on `/`. Markup: `<nav class="breadcrumb" aria-label="{site.breadcrumb.label}"><ol class="breadcrumb__list">`.
- **toc**: `resolveToc(tree)` scans `text` blocks of the page, but not fragments or header
  and footer, for `<h2>` (and `<h3>` with `deep`). It adds `id` attributes with unique
  slugs (`-2`, `-3` for repeats) and fills the toc items. It runs only when the page has a
  `toc` block, so pages without one are unchanged. Markup: `<nav class="toc"
  aria-label="{site.toc.label}">`.

## R8. Naming convention and migration

- Rule: inside a component's root, every class is `name`, `name__*`, `name--*`, a plain
  variant (kept one release), or an atom class.
- Test: render every registered component with a fixture block, parse the class attributes
  (regex over the HTML), and assert the rule.
- Migration map:
  - `hero-media` → `hero__media`, `hero-body` → `hero__body`;
  - `card` → `cards__item`, `card-body` → `cards__body`;
  - `column` → `columns__column`;
  - `answer` → `accordion__answer`;
  - `summary` → `list-pages__summary`;
  - `search-form` / `search-status` / `search-results` → `search__form` / `search__status`
    / `search__results`;
  - `table-scroll` → `table__scroll`;
  - `site-logo` → `site-logo` (root), unchanged;
  - `visually-hidden` stays as a global utility, allowed by the test.
- The search client script and the `base`/`senda` CSS are updated in the same commits.

## R9. Derived components

The manifest gains:

```json
"components": { "article-teaser": { "extends": "teaser", "variants": ["featured"], "defaults": { "action": "Read more" } } }
```

Validation (`ThemeError`):
- `unknown_component`: the base is not a core component;
- `invalid_manifest`: the base is a derived component, the name collides with a core
  component, or a default key is not in the base's `defaults` list.

Children override parents by name. Resolution, `applyDerived(tree, components)`, runs
right after parsing, so links, images and fragments see the core type. The block becomes
`{ type: base, variants: [...declared, ...editor], derived: name, defaults }`. Renderers
add the `name` hook class and read `block.defaults`. `collectBlockTypes` adds both base and
derived names, so theme files scoped to either load. Theme scope validation accepts
derived names from the same theme chain.

## R10. Senda content v1

Recreated through the Drive connector, in dependency order: pages first, then the pages
that link them, then the home. The old Docs go to the trash.
- **Photos**: `https://picsum.photos/seed/senda-<topic>/<w>/<h>`. Hero 1600×700, featured
  1200×860, cards 800×600; Docs imports them.
- **Home**: carousel (3 slides), teasers, `teaser (featured)`, `list-pages (cards)` for
  magazine with `sort | date` and `limit | 4`, `teaser (wide)`, `list-pages (cards)` for
  adventures.
- **Pages**: articles and trips get `image`, `description` and `published` metadata. The
  `standard` and `article` templates add a `breadcrumb`.
