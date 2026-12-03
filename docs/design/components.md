# Components: core catalog, extension and the component library

Status: core catalog, naming convention and extension levels 1–3 implemented (spec
`specs/004-core-components/`); the component library site and level 4 are not; §6 holds the agreed next steps. The blocks that exist today are listed in
`README.md`. Inspired by Adobe's AEM Core Components and their library site
(https://www.aemcomponents.dev/).

## 1. Principles

- **Granular core components.** Each component has one purpose. Composites such as
  `teaser`, `hero` and `cards` are built from shared atoms (image, title, text, button),
  so each rule exists once (constitution II).
- **A contract per component**:
  - the Doc table an editor writes (first cell `name (variants)`, then rows and columns);
  - the semantic HTML it produces, with stable class names;
  - its variants;
  - the visitor texts it uses, from the locale catalogs;
  - its accessibility behavior;
  - any JavaScript, which is minimal, optional and works without scripts.
- **Stable, namespaced markup.** Class names follow one convention, so themes can rely on
  them: `block-name`, `block-name__element`, `block-name--variant`. Moving today's blocks
  to it is part of the components feature.
- **Content stays readable in Docs.** A component never requires markup or code from the
  editor.

## 2. Core catalog

Mapped from AEM Core Components. Columns: what we have, and when the rest comes.

| Group | AEM Core Component | Here | Status |
|---|---|---|---|
| Structure | Page | page rendering, templates, layouts | done |
| | Navigation | `nav` (list of links, one submenu level, collapse toggle; `side` variant for a section's menu, vertical, no toggle) | done |
| | Language Navigation | `language-nav` | with localized content |
| | Breadcrumb | `breadcrumb` (from the section down to the page; `home` variant adds a home item) | done |
| | Language switcher | `language-switcher` (the page in each of the site's languages; `short` variant shows codes) | done |
| | Quick Search | `search` | done (local index) |
| | Table of Contents | `toc` (from the page's headings, `deep` for h3) | done |
| | — | `pager` (previous and next page in the order of a menu with `nav`'s settings) | done |
| Content | Title | `title` (level and variants, e.g. underline) | done |
| | Text | implicit `text` | done |
| | Image | `image` | done |
| | Button | `button`, `buttons` (links with variants) | done |
| | Teaser | `teaser` (image, pretitle, title, text, actions; variants hero, featured, wide; fills from the linked page) | done |
| | Download | `download` (asset link with size and type) | later |
| | List | `list-pages` (`cards`, `teasers`, `dates`, `related`, `filter`; `sort`, `limit`, `tag`) | done |
| | Experience Fragment | `fragment` + site header and footer (`site.config` `header`/`footer`) | done |
| | Content Fragment, CF List | structured content (Sheets as data) | later, own design |
| | Embed | `embed`, `video` | done |
| | Separator | `separator` (a visible divider, not the region break) | done |
| | Social Media Sharing | `share` (plain share links from the page address, no third-party script) | done |
| | Progress Bar, PDF Viewer | none | not planned |
| Container | Container | regions and `section-metadata`; `columns` | done |
| | Carousel | `carousel` (accessible, opt-in pausable autoplay, reduced-motion aware; `gallery` for image-only slides) | done |
| | Tabs | `tabs` (WAI-ARIA tab list built by script; headings without it) | done |
| | Accordion | `accordion` | done |
| Form | Form container, text, options, hidden, button | `form`, `form-*` fields | proposal in `docs/design/forms.md`; needs a place for answers |
| Ours | — | `hero`, `cards`, `cta`, `gallery`, `table`, `columns`, `metadata` | done |
| | — | `code` (a command or code as written, language, copy button), `note` (aside; `tip`, `warning`), `steps` (numbered steps with an optional screenshot) | done |
| | — | `profile`, `profiles` (people as fragments), `page-author` and the byline (page `author` metadata), `facts`, `page-image` | done |

## 3. Extending components

**Since feature 020 (2026-10-13)** components extend as in AEM and EDS: every component is
a folder (`component.json`, `<name>.liquid`, part files, `<name>.css`, `<name>.js`), in
layers (core → libraries such as a company "commons" → theme → the site's
`conf/components/`), overridden file by file and inherited with `extends`. The model and
its mapping to AEM and EDS: `specs/020-component-folders/spec.md`. What follows describes
the earlier levels; their Drive formats still work with a warning while they move to
folders.

### Earlier levels (features 004 to 017)

Comparable to AEM's style system and proxy components (`sling:resourceSuperType`),
cheapest first:

1. **Variants (style system).** `teaser (featured, dark)` adds modifier classes. A theme
   styles them; no code. This is where most design work happens.
2. **Derived components (proxy).** A theme or site manifest declares a new name that
   extends a core component, with fixed variants and default values:

   ```json
   { "components": { "article-teaser": { "extends": "teaser", "variants": ["featured"], "defaults": { "action": "Read more" } } } }
   ```

   Editors write `article-teaser`; it renders as a `teaser` with its own extra class, so a
   theme can style it apart. Because a derived component is only data, editors can also
   declare one in Drive, in the `components` tab of `site.config` (`name | extends |
   variants | defaults`, with defaults written as `action: Read more`). A row there wins
   over a theme declaration with the same name. A bad row is a warning, not an error. Warnings, contracts and accessibility come from the core
   component.
3. **Decoration (progressive enhancement).** A theme script scoped to a component
   (`docs/design/themes.md`, block scope) enhances the rendered HTML in the browser, as
   Adobe EDS block decoration does. Without the script, the core markup still works.
4. **Template components (§6.3, features 015 and 016).** One part of a component's
   markup comes from a Liquid template; a derived component overrides one part and
   inherits the rest. A whole new component is a field list plus a template.

Drive never supplies code at any level. Liquid templates are not code: they cannot run
anything, and their output is escaped and filtered (§6.3).

## 4. The component library site

SeedPage documents its components with a site built by SeedPage itself, like
aemcomponents.dev and the `/components/catalog` of the original plan:

- one page per component: what it is for, every variant shown live, the exact table to
  write in a Doc, the generated HTML, keyboard and screen-reader behavior, and the visitor
  texts it uses;
- content lives in a Drive folder (`components-library`), so the library is also the
  editors' guide and an end-to-end test of every component;
- it is built with each theme. The same library rendered with `base` and `senda` shows
  what a theme changes, which also works as a visual regression check;
- a component without a library page is not finished.

## 4b. Implementation notes

- Every component is a module in `src/components/` with `{ name, render, css, prepare?,
  client?, defaults? }`. `src/components/index.js` is the registry used by the renderer,
  the stylesheet, theme validation and the published component scripts.
- `prepare(block)` runs right after parsing to report editor warnings. Components read
  links and images from the resolved rows at render time, so Drive links and images are
  always resolved first.
- Composites may contain other components' markup (a carousel slide is a teaser). The
  namespace test allows these declared nestings.
- A template's header and footer are rendered once per language and placed on every page
  (feature 056), so a component renders a block the same on any page. One whose markup names
  the page it is on (its address or title) declares `pageBound: true` and is rendered with each
  page; only `share` does today, and the namespace test fails for any other that reads the page.
  Ids from `nextId` are unique in their piece (`header-nav-1` in the header).
- What depends on the current page is done in the browser: `nav.client.js` marks the current
  link with `aria-current="page"`, `language-switcher.client.js` points each language at the
  page's translation from `<html data-translation-<tag>>`. A theme's menu or switcher styles
  `[aria-current]` and works without scripts (no mark, links to each language's home).
- Derived components resolve right after parsing, so later steps see the core type. The
  root gets the derived name as its first class, and theme scopes accept derived names.

## 5. Order

1. Feature 003: themes and site chrome, with `nav` as the first component that follows
   these conventions.
2. Components feature:
   - atoms `title`, `button` and `separator`;
   - `teaser`, `carousel`, `tabs`, `breadcrumb` and `toc`;
   - the `list-pages` variants;
   - markup naming applied to every block;
   - extension levels 1 and 2.
3. The component library site, then the Senda content using the new components.
4. Later: `language-nav` with localized content, `download`, `form`.
5. Proposed order after feature 008 (§6): editor catalog (009), data sources (010),
   template components (011), then the visual editor.

## 6. Proposal: editor catalog, data sources, template components (2026-10-11)

Agreed direction; each part becomes its own feature.

### 6.1 Editors find components (feature 009, implemented)

Implemented in `specs/009-editor-catalog/`. The palette copies the table to the clipboard
instead of inserting it, so the sign-in needs no write scope.

- **Field schema per component**: each field's name, type (text, image, link, list),
  whether it is required, and the label editors see. It is the single source for the Doc
  table, validation, the library page, the palette, and later the visual editor and AI
  page generation.
- **Component library site**, as §4.
- **Palette in the publishing extension**: a side panel in Google Docs lists the components
  the site accepts (SeedPage, theme and `site.config` derived ones) with their variants. "Insert"
  writes the ready table at the cursor with the editor's own token.
- **Rejected**: documentation only, which is today's gap. A Google Workspace add-on was
  also rejected: the extension already runs in Docs and has the sign-in.

### 6.2 Composing pages visually (later, premium)

Replaced by the in-context editing proposal: `docs/design/in-context-editing.md`
(edit mode on the preview, dialogs from the component schema, drag and drop, all written
back to Drive).

**Rejected**: a page model stored by SeedPage. It would make SeedPage a second content
store.

### 6.3 Template components (parts implemented in feature 015)

Implemented: parts of `teaser`, `cards`, `hero` and `profile` (list in `README.md`) can be
replaced by `<component>.<part>.liquid` files from themes or `conf/components/`; how to
use them is in `README.md` ("Component templates"). Differences from the proposal below:

- the core parts stay JavaScript and a template receives their markup as `core`, so sites
  without templates render exactly as before and pay nothing;
- one folder of flat files (`trip-teaser.title.liquid`) instead of a folder per component;
- the safety check covers the template source and the URLs it outputs; `echo` is refused
  because it skips escaping.

New components (feature 016): a field list (`title, text:richtext, photo:image`) in the
`components` tab or a theme manifest, plus `<name>.liquid`. The field list is a column of
the tab rather than a separate schema Sheet, so one row declares the component. Editors
see it in the panel and the library like a core component.

Feature 017 adds repeated items (an `items` field list; every other row is one item),
CSS for components declared in Drive, and parts for `cards`, `hero` and `profile`.

Original proposal:

AEM anatomy mapped:

| AEM | Here |
|---|---|
| dialog | field schema (6.1) |
| HTL | Liquid template with named partials |
| clientlibs | theme CSS/JS scopes (exists) |
| Style System + policies | variants with editor labels; allowed variants per site or template |
| `resourceSuperType` + overlay | `extends` (exists) + override of one partial |

- **Core components become partials.** For example `teaser/image`, `teaser/pretitle`,
  `teaser/title`, `teaser/text` and `teaser/actions`. A derived component overrides
  `teaser/title` only; accessibility, warnings and link resolution still come from the
  core.
- **Liquid** (`liquidjs`):
  - built for untrusted template authors (Shopify), with no code execution;
  - known to GitHub Pages users through Jekyll;
  - partials (`{% render %}`), filters and loops, with auto-escaping.
- **Where templates live**:
  - in themes (git), reviewed;
  - optionally in Drive under `conf/components/` (admins only, feature 008). The schema is
    a Sheet and the template is a plain `.liquid` file, not a Google Doc, because Docs
    replaces quotes. Drive templates pass an HTML allowlist (no `<script>`, no `on*`
    attributes) and the site CSP still applies.
- **Rejected**:
  - Handlebars: its logic lives in JavaScript helpers, which is code.
  - Mustache: too limited for partial overrides.
  - Nunjucks, JSX, Lit: unsafe for Drive authors; possible later for git-only themes.
  - Templates in Google Docs.

### 6.4 Data sources (implemented in feature 014)

What exists: the teaser filled from a linked page; `list-pages` (tags, sort, limit,
related, filter); people as fragments.

Proposed:
- **Collections in Sheets**: one row per item (products, events, team). A component binds
  to one, for example `cards (source: products, limit: 6)`.
- **Static JSON**: `.json` files in `content/data/`, or an allow-listed URL read at build
  time.
- **JSON output**: each collection is also published as `/data/<name>.json`, for browser
  filtering (as search does) and headless use.
- "Dynamic" means computed at build time. Live data without a rebuild needs a browser
  script reading the published JSON.
- **Rejected**: runtime server fetches. They need a server, against the static-only
  output.
