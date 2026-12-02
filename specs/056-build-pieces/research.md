# Research: Build from precompiled pieces

What the build does today, read from the code, and the decisions for each place it has to change.

## Where a build spends its time today

- `pipeline.js` reads each page to build with `readDoc` (Docs API through the store). The
  service's build store (`serve.js` `storeOf`) and `build-site.js` use the plain Drive client; only
  the author interface wraps it in `createCachedDrive` (kept per site under
  `<workspace>/drive-cache/<site>`). A full build of a Drive site reads every page Doc again.
- `cache.js` `planBuild` already keeps, per page, `deps` (fragments, settings, images,
  collections) and `summaryDeps` (pages it shows a summary of). A change to `global` (settings,
  policies, resources, templates) or to an `external` forces a full build. `site-pages`, the hash
  of every page address, is an external: any page added, removed or moved rebuilds every page.
- Each page is built whole: `buildPage` composes template + containers, resolves fragments
  (memoised per build in `loadFragment`), menus, lists, switchers, then `renderPage` renders the
  whole tree, then two passes run over the body: `prioritizeFirstImage` and `outlineHeadings`.
- The search index, the stylesheet, the sitemap and the platform files are written only when
  `plan.full`. **Found while reading:** an edit to one page that is not a full build leaves the
  search index (and, for a new component type, the stylesheet) as they were. Fixed by this feature
  (per-page entries are kept; see data-model).

## Decision 1: kept content in builds

- **Decision**: builds use `createCachedDrive` with the same file store as the author interface
  (`<workspace>/drive-cache/<site>`); `build-site.js` takes an optional `--cache <dir>`.
- **Rationale**: it exists, is tested and already re-reads a Doc only when a folder listing shows
  a new `modifiedTime` (edits in Google Docs included) and when image addresses expire. The build
  lists every folder first (`store.map()`), which is what the cache needs.
- **Alternatives**: a second cache for builds (two copies of the same Docs, two invalidation
  rules); keeping parsed trees instead of API JSON (saves parsing, but parsing is cheap next to a
  request and the API JSON is what the author interface keeps).

## Decision 2: page-independent menu and language switcher

- **Menu**: `nav.liquid` drops the server-side `aria-current`; `nav.client.js` (already loaded on
  every page with a menu) sets `aria-current="page"` on the links whose resolved `pathname`
  equals `location.pathname` (with `index.html` stripped). Comparing resolved paths keeps working
  under a base path, which `withBasePath` writes into the hrefs at publish.
- **Switcher**: in the HTML each language links its home (`language.prefix`), the current
  language is the `<span aria-current>` as today (constant within a language). The page's own
  shell carries its translations as `data-translations` on `<html>` (JSON `{ tag: path }`), on
  every multilingual site, domain or not. A new `language-switcher.client.js` points each link to
  the page's translation when there is one.
- **Rationale**: one source that does not depend on a domain. `hreflang` links need absolute
  addresses (Lighthouse's SEO audit fails relative ones), so they cannot serve sites without a
  domain; they stay as they are for search engines.
- **Alternatives**: one header piece per page (no gain); reading `hreflang` (missing without a
  domain); a JSON `<script>` block (more markup, same effect).
- **Without scripts**: the menu has no mark; the switcher goes to each language's home.

## Decision 3: what a piece is

- **Fragment piece**: the rendered inner HTML of a resolved fragment (its row of components), in
  one language, rendered once per build per distinct input. The wrapper the template puts around
  it (`fragment-header` classes, column spans) is rendered per page: it is a few lines.
- **Content piece**: per page, the rendered HTML of each of its editable containers' content,
  with its block types, search entry, warnings and the inputs it used.
- **Shell**: per page, `<head>`, `<html lang data-translations>`, the template's own locked
  components, assets and resource tags. Rendered on every join: no Doc read, cheap.
- **Page-bound components** (rendered with the page, never shared): those whose output depends on
  the page's address or title: `breadcrumb`, `share`, `toc`, `list-pages` and `teaser`/`carousel`
  only when configured relative to the current page. Each component declares `pageBound` in the
  registry; a fragment holding one is rendered per page (correct, just not shared).
- **Rationale**: the expensive work is reading and resolving content; the split follows what the
  dependency data already knows (page Doc vs fragments vs template).

## Decision 4: ids, indentation and whole-page passes

- **ids**: `nextId` counts per piece with the piece's name as prefix (`header-nav-1` instead of
  `nav-1`), so a piece renders the same wherever it lands. Output ids change once for every site;
  they are internal (`aria-controls`, tab panels).
- **Indentation**: pieces render at depth 0 and are indented when joined (a line prefix).
- **First image and heading outline**: they read the whole body, so they run after the join,
  over the joined HTML (string passes, milliseconds per page).

## Decision 5: page list changes without a full build

- `site-pages` stops being an external. The page list becomes an input of the summaries: pieces
  that show summaries (`nav`, `list-pages`, `teaser`, `carousel`, `breadcrumb`) are re-resolved
  from the kept summaries (no Doc read) and rendered again only when their resolved items changed.
  Pages whose content holds such a block are re-resolved the same way.
- The sitemap, search index and root redirect are rewritten whenever a page was added, removed,
  moved or changed, from kept per-page entries.

## Decision 6: where pieces are kept

- **Decision**: a `piece-store` adapter: content-addressed files `<state dir>/pieces/<hash>.html`
  plus entries in `build-state.json` (version bumped to 2). A memory store for tests. Pieces no
  page references after a build are deleted.
- **Rationale**: state stays small (3000 pages x tens of KB of HTML would bloat one JSON file);
  identical pieces (the header of 3000 pages) are stored once.
- **Version 1 state or missing pieces**: treated as a first build (FR-011).

## Decision 7: the guarantee

- A test builds the demo site and every starter twice: from scratch (`pieces: false`) and through
  a sequence of incremental builds with pieces (change a fragment, a page, add a page, remove one),
  and compares every output file byte for byte after each step.

## Decision 8: measurement

- `scripts/build-bench.js` (`npm run bench:build`) generates a site of N pages (default 3000) as a
  folder site (files store) and on `FakeDrive` with a read limiter at 300 reads per minute
  (configurable; Google's default Docs read quota per user). It times full build, header change,
  page change, new page, and prints pages rendered, pieces rendered, Docs read. Runs before any
  change (baseline recorded in `quickstart.md`) and after each phase. Not part of `npm test`.

## Order of work

Measure, kept content (largest gain, smallest change), page-independent menu and switcher,
pieces, page-list changes. Each step ships on its own and keeps the comparison test green.
