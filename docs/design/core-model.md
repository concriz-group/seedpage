# Core model: pages, templates, components, layout

Status: implemented on the `redesign/core-model` branch (2026-10-27). It replaces the
page, template, layout and site.config model; the state before this redesign is tagged
`v0-full`. Decisions taken while implementing are marked *(implementation)*.

## 1. Rule 1: the editor knows almost nothing

- A new site works before anyone configures anything: a starter brings templates,
  header, footer, theme and example pages.
- An editor only writes **page content**: the components of the page, in order.
- Everything else (structure, layout, look, settings) has a default and lives where the
  editor never has to look.
- Complexity is allowed only where it is named and owned:

| Who | Touches | Needs to know |
|---|---|---|
| Editor | page content, fragments' content, images, collection rows | components and their fields |
| Site admin | templates (structure, policies, layout), site settings, theme choice | templates, containers, the grid |
| Developer | components, themes (git) | the component model |

## 2. Concepts

Few concepts, each with one job, named after AEM where AEM has one.

| Concept | Job | AEM | Stored as |
|---|---|---|---|
| Page | content of one address | page | a Doc, components only |
| Page properties | template, description, date, tags, noindex, canonical, `og_image`, `meta-*`, hide in navigation; page layout | page properties | `content/page-settings/` (§4) |
| Template | the structure shared by every page made from it | editable template | `conf/templates/<name>/` (§5) |
| Container | a named area of a template where content goes | layout container / parsys | part of the template |
| Component | a typed piece of content with fields | component | code (git); in a Doc, a table |
| Fragment | reusable content (header, footer, a promo); edited like a page of one open container | experience fragment | a Doc |
| Tag | a label pages share: a slug that never changes (a path makes the tree), a title, a title per language; content, kept by editors | tag (`/content/cq:tags`) | a row of `content/tags` (a Sheet) |
| Collection | rows of data shown by components (prices, hours, a menu): its columns are its shape, no page per row; made in the Data section with a name and columns, in every language | list; Edge Delivery sheet | a Sheet (a folder site: JSON naming its `columns`) |
| Content model | the fields and types of a kind of content, its detail template and channels (§5b) | content fragment model; WEM content type definition | `conf/models/<name>` (a Sheet) |
| Item | one piece of content of a model, its field values; its pages are generated (§5b) | content fragment; WEM content instance | a Doc with one table, in `content/items/<model>/` |
| Theme | the look: CSS, tokens, breakpoints | client library + style system | git |
| Site settings | the few things only the site knows | site root properties | `conf/site` Sheet (§7) |

## 3. Drive layout

```text
<site>/
  content/                      editors
    pages/                      Docs; the folder tree is the address tree
      about/team                a page (Doc); with languages: en/about/team, pt-br/about/team
    page-settings/              same tree as pages/, one Sheet per page
      about/team                properties and layout of pages/about/team
    fragment-settings/          same tree as fragments/, the layout of each fragment
    fragments/                  header, footer, ... (or en/, pt-br/ ... with languages)
    assets/                     images and files
    data/                       collections (Sheets)
    items/                      content items (§5b): <model>/<any group folders>/<item> (with languages: <lang>/<model>/...)
  conf/                         admins
    site                        site settings (Sheet)
    policies                    allowed components per policy (Sheet)
    templates/
      article                   a template (Sheet: template, structure, layout tabs)
    models/
      event                     a content model (Sheet: model, fields, channels tabs; §5b)
    resources                   external addresses to load, and where (Sheet)
    integrations                integrations switched on, with their keys (Sheet, once one exists)
```

- `content/` and `conf/` stay split so Drive sharing separates editors from admins.
- Every configuration file (site, page settings, templates, policies) is a Google Sheet,
  editable in the browser with Drive's history. Nesting is a `parent` column.
- **Preview** is Drive itself: what is in Drive now, rendered. **Publish** is what was
  built and published to GitHub Pages.
- Language exists only in `content/`. Templates, settings and layouts have none.
- A site either has languages or it does not; no mixture. Without languages, `pages/`,
  `page-settings/` and `fragments/` hold the tree directly. With languages, every
  language, the default one too, has its own folder in each of them (`pages/en/`,
  `pages/pt-br/`) and nothing sits at their root. Every language is published under its
  prefix (`/en/about/team/`); `/` redirects to the site's `home_page` (§7).
- `conf/site` says whether the site has languages (`other_languages` filled in); a
  language folder it does not list, or a page at the root of a site with languages,
  warns and is not published.
- **No page without the pages above it.** A page needs every page above it, up to its
  language's home (`/es/magazine/ski/` needs `/es/magazine/` and `/es/`). One that lacks
  them (made in Drive, or brought by a migration) warns (`page_without_parent`) and is not
  published, with every page under it. The console never hides it: every language of the
  site sits at the root of the tree, a missing page shows in its place as "missing page"
  with **Create this page** (a copy of the same page of the main language, its content and
  properties, to translate there), and the pages left out under it show there as not
  published. A tree is filled from the top.
- **Pages not translated yet** (2026-11-19). In a language whose home is there, every page
  of another language that it lacks shows in its place in the tree, faded, as "not
  translated yet", with **Create this page**: a copy of the page it translates (the main
  language's when there is one), its content and properties, to translate there. A page's
  details list it in every other language: **Show** where it is, **Create** where it is
  not, or which page above it to create first. Machine translation of that copy is a
  later step (the connector's was removed); nothing ever fails silently, as a rollout of
  a subpage does in AEM.
- **AI agents** (2026-11-19, `specs/031-ai-agents-mcp/`): the person's own agent works
  through SeedPage's MCP server with the console's operations, not around them; it changes
  content and settings, never code.
- **Code only in git**: components, themes, integrations and any CSS or JS of the site.
  Drive holds only content, configuration and references (keys, external addresses).
- No `layouts/`, `components/` or `resources/` folders: layout is part of the template;
  code lives in git.
- **Drive is SeedPage's repository, like the JCR under AEM.** The author UI is how 99% of
  changes are made; Drive is the same data one level down: technical, but readable,
  with names and a tree that say what each file is. A person can open a template's Sheet
  and change it, the way one can edit a node in CRXDE.

## 4. The page: content in the Doc, configuration beside it

- The Doc holds **only components**, in order: text, headings, images and component
  tables. No metadata table, no template-metadata, no section-metadata.
- A new Doc with no properties is a valid page: template `page` (§5), layout 12
  columns everywhere.
- Page properties and layout live in `content/page-settings/`, a tree that mirrors
  `pages/`: the settings of `pages/about/team` are the Sheet `page-settings/about/team`.
  - It is under `content/` because properties and page layout are editors' work, as in
    AEM, and the author UI writes with the editor's own Google account.
  - Each settings Sheet also holds its Doc's file ID. The author UI moves and renames both
    together; when someone moves or renames a Doc in Drive, SeedPage finds its settings
    by the ID and puts them back in the mirrored place, with a note in the report.
  - A page with no settings file uses the defaults, so the basic tier needs none.
- A page's settings Sheet has two tabs:

  `properties`:

  | key | value |
  |---|---|
  | template | article |
  | description | Who we are |

  `layout`, one row per component (§6):

  | component_type | component_id | sm | md | lg | hidden | element_id |
  |---|---|---|---|---|---|---|
  | teaser | kix.k3j9 | | 6 | 4 | | |

- Rejected: a settings file beside each Doc (doubles the tree editors see, mixes
  configuration into the content folders); Drive `appProperties` (30 entries of
  124 bytes, too small for a layout).
- Each component of a Doc has a stable identity, its `component_id`: a Docs **named
  range** around its table, named `cms:<id>`, invisible in the Doc and never typed by
  anyone. It follows the table through edits around and inside it. *(implementation)*
  The id is in the range's name, which SeedPage chooses, so a table SeedPage rewrites
  keeps it.
  - The build reads with read-only access, so it never writes ranges. The author
    interface names every table without a range when it opens a page, before any change
    (with the person's sign-in and permissions). A table copied or cut and
    pasted in Docs loses its range, so it gets a new identity and starts with the
    default settings.
  - The behaviour of named ranges under edits in the real Docs is to verify on a real
    site; the tests use a fake of the Docs API (`src/docs-fake.js`).

## 5. Templates

As in AEM editable templates, a template is the part of a page that is the same on every
page made from it. A template is one Sheet, `conf/templates/<name>`, with three tabs:
`template` (label), `structure` and `layout`.

### Structure: locked by default, containers are where pages write

`template`:

| key | value |
|---|---|
| label | Article |

`structure`, one row per component, in screen order; `parent` puts a row inside a
container:

| component_id | component_type | parent | editable | policy | element | fragment | variants |
|---|---|---|---|---|---|---|---|
| header | fragment | | | | | header | sticky |
| breadcrumb | breadcrumb | | | | | | |
| body | container | | | | div | | |
| main | container | body | yes | main | main | | |
| aside | container | body | yes | sidebar | aside | | |
| footer | fragment | | | | | footer | |

`layout`, the spans of the structure (rows left out span 12):

| component_id | sm | md | lg |
|---|---|---|---|
| main | 12 | 8 | 8 |
| aside | 12 | 4 | 4 |

- Structure components are **locked** by default: the same on every page, changed only
  in the template.
- A container marked `editable` is an area where each page adds its own components (the
  unlocked containers of AEM).
- **Policies**, as in AEM, live apart from templates and are shared: one Sheet,
  `conf/policies`, a row per policy (`sidebar | text, teaser`). A container names one in
  its `policy` column, and changing the row changes every template using it. `allowed`
  lists the components the palette offers in that container. A container without a
  policy takes any component; a simple site never writes one.
- **Only containers can be unlocked.** A page's content is always in its Doc, inside
  containers.
- **Fragments are always placed by a fragment component**, in a template or in a page's
  content; never through a page property.
- Header and footer are locked fragments here, not site settings. A template without a
  header leaves it out; a landing page template can point at another fragment.
- A template has **no language**. Locked components show page data (breadcrumb)
  or fragments, which have languages.

### Which template a page uses

- The author picks the template when creating the page in the author UI, from every
  template of the site; it is kept as `template` in the page's settings.
- A Doc created directly in Drive, with no settings, uses `home` at `pages/index` and
  `page` everywhere else.

### Page title and address

- The **title** is the Doc's Heading 1. The template has no `title` component.
- The Doc's **name** in Drive is the page's slug (`about-us` → `/about-us/`); an `index`
  Doc takes its folder's name, as today.

### When a template changes

- Structure, policies and layout apply to every page of the template at the next build.
- A page moved to a template without one of its containers keeps that content in the Doc
  but does not show it, with a warning naming the container. Nothing is deleted.
- A page whose template was deleted uses `page`, with a warning.

Starters ship `home`, `page` and `article`; a site may never need another. The console's
Templates section makes one blank (one container) or as a copy of another (New template, Copy:
its pieces, containers, policies and widths, no content types) and deletes one nothing uses (never `page` or `home`,
not one a content type makes its pages with, not while pages use it; specs/045).

## 5a. The page tree, navigation and fragments

### The page tree

- A page is a Doc; its name in Drive is its slug.
- As today, a folder's own page is its `index` Doc: `pages/about-us/index` is
  `/about-us/`, `pages/about-us/team` is `/about-us/team/`, `pages/index` is the home.

### Navigation comes from the tree

- The `nav` component builds the menu from the page tree, as AEM's Navigation component
  does. Its dialog has a **navigation root** (the page whose children make the menu,
  picked from the tree) and a **depth** (how many levels of submenus). A new page under
  the root shows up in the menu by itself.
- A page property `hide in navigation` leaves it out (legal pages, landing pages).
- The order of the menu's items is a setting of the `nav` component, not of the pages:
  - `title`: automatic, every page under the root, from A to Z.
  - `manual`: a multifield in the dialog where the editor adds pages and drags them into
    order; only the pages in the list show up. Each item brings its children up to the
    depth, from A to Z. A listed page with `hide in navigation` stays hidden, with a
    warning. An item shows the label written for it, else the page's title.
- In each language the menu shows that language's translations and titles: nobody writes
  a menu per language.
- A hand-made list of links stays possible for the rare menu that is not the tree (the
  footer's links): the `links` component.

### Fragments

- A fragment is a Doc in `content/fragments/` with components, like a page without a
  template: shared content that editors change once for every page (footer text,
  address, a promotion).
- The template places it with a locked `fragment` component. Header and footer are
  fragments so that every template shares the same ones. Editors may place a `fragment`
  component anywhere in a page, like any component; by default every container allows
  every component, and a policy only limits that when someone needs it.
- A fragment is a part of a page: its components span 12 columns by default and the
  editor resizes them as in a page, saved in a settings Sheet like a page's
  (`content/fragment-settings/`, mirroring `fragments/`, same `layout` tab). It may hold
  containers, marked as in a page (`container_mode`, §9).
- A site either has languages or it does not; no mixture. Without languages, fragments
  sit at the root of `fragments/` (`fragments/footer`). With languages, every language,
  the default one too, has its own folder (`fragments/en/footer`,
  `fragments/pt-br/footer`) and nothing sits at the root. The header is a fragment like
  any other.

## 5b. Content models and items

Feature 037 (`specs/037-content-types/`). Some content always has the same shape: events,
news, jobs, products. A **content model** gives it typed fields and a fixed layout; editors
fill a form and get a finished page. As in OpenText WEM, data and page are separate: an
**item** holds only its values, and its pages are generated by the build. Unlike AEM, no page
or component is made per item.

- **Model** (`conf/models/<name>`, admins): tab `model` (`label`, `label:<lang>`, `template`,
  the fields that play `title_field`, `description_field`, `image_field`, `date_field`,
  `tags_field`), tab `fields` (`name | type | label | label:<lang> | required | translated |
  options`; types text, richtext, image, link, date, datetime, number, boolean, option, tags,
  and item: another item, of the model its `options` names, written by its name; on a detail
  page it shows as that item's title, linked to its page when it has one here, see
  specs/040-item-references),
  tab `channels` (`site | parent | canonical`). Made and changed in the console too (Content,
  advanced options: New type, Edit type), never only in the Sheet: saving says first what a
  change does to items already written; a renamed field is renamed in every item and in the
  template's bindings, a removed one leaves them; a type with items is not deleted. A collection
  becomes a type from the Data section (Make it a content type, specs/042): a field per
  column, an item per row in every language (the row at the same place is its translation),
  a field's label in each language from that language's header or a known translation of
  common names (price, category...), the collection left as it is. A new type gets a template of its own unless one is chosen:
  the site's page template with its fields placed (title, picture, description, a facts list,
  formatted texts), like WEM's default presentation or AEM's content fragment component
  (specs/043-ready-types).
- **Item** (`content/items/<model>/<groups>/<slug>`, editors): a Doc (a JSON page file on a
  folder site) with one table named after the model, a `field | value` row per field. The
  first folder is the model; folders below it are the editor's groups and never part of an
  address. Edited in the console's Content section, a form made from the model. When the
  model's template has editable containers, the item's file also holds its page's own
  components after its table, edited in the page editor (Edit its page; specs/041).
- **Detail pages**: each complete item becomes, per channel on this site, a child of the
  channel's parent page (`/events/<slug>/`), laid out by the model's template. A locked
  component of that template takes item fields through its `fields` column
  (`image=cover; text=title,description`, `items=start,venue` for a list like `facts`), ticked
  in the template editor's dialog of that component.
  Detail pages are in the sitemap, search and breadcrumb, never in menus. An item with a
  required field empty has no page.
- **Where they may live**: a template lists `allowed_models` (its `template` tab); a channel
  under a page whose template does not allow the model makes no pages. At most one channel per
  site, so an item has one address per site. Moving or renaming the parent page in the console
  moves its channels.
- **Lists**: `list-pages` takes `model`, sorts by a field (`sort | -start`), filters by one
  (`filter | start >= today`), groups by a folder of the model (`festival-2027`), by tag across
  models, or by hand (rows that are links, in that order, picked in the list's dialog). A list
  filtered by a date against `today` also carries, hidden, the items a later day may show; a
  small browser script shows it as of the visitor's day, so past events leave without a new
  build (specs/039-dated-lists). Each model is also published as `/data/<model>.json`.
- **Languages**: an item per language folder at the same path; fields not `translated` are the
  main language's. The console's Translate on an item copies it to the other language's folder.
- **Several sites** (built together, `build-all`): a site names others in `item_sources`; their
  channels naming it make pages here. One channel per model is canonical (or the item's own
  `canonical | <site>` row); the other sites' pages point there and stay out of their sitemaps.

## 6. Layout

- The grid has 12 columns. Every component spans 12 by default, at every breakpoint.
- A span can be set per breakpoint (`6` from `md`, `4` from `lg`), and a component can be
  hidden at a breakpoint.
- Template layout sets the structure; page layout sets the components inside unlocked
  containers. A page cannot change locked components.
- Both are edited in the author UI with device widths side by side, by dragging the edge
  of a component, as AEM's layout mode does.
- Every template has a **root container**, the whole page, always full width (decided
  2026-10-28). It is not a row of the structure and cannot be removed or moved; every
  piece sits inside it.
- Width and centering are the editor's, component by component, never a hidden rule: a
  span and an **offset** per breakpoint (empty columns before it, `offset` column,
  `md:1, lg:2`), dragged from its edges in Layout. Every container is its own 12-column
  grid, so a wrapper of 10 columns moved 1 is centered, and a 12/12 component inside it
  fills the wrapper's 10. A wrapper is a container like any other: the editor adds it when
  they want one.
- Nothing runs wider than its own column unless its layout says so: there is no "full"
  variation or edge-to-edge trick in a theme. A container or fragment has a **width** in
  its layout (decided 2026-11-23, feature 036): `content` (the theme's reading width,
  centred; the default at the page's root), `band` (its background from edge to edge, its
  content at the reading width) or `full` (all of it edge to edge), chosen in Layout mode.
  A variation of a container or fragment comes from the theme (`sticky`, `band-dark`) and
  never changes its width; a style arranges what is inside a box, never the box (checked by
  `theme-box.test.js`).

### The grid is delegated to a CSS framework

SeedPage does not write its own grid. Layouts are stored neutral (component, breakpoint,
span) and a **grid adapter** turns them into a framework's classes:

| Adapter | Classes for "12, 6 from md, 4 from lg" | Breakpoints | CSS |
|---|---|---|---|
| `bootstrap` (default) | `col-12 col-md-6 col-lg-4` in a `row` | sm 576, md 768, lg 992, xl 1200, xxl 1400 | `bootstrap-grid.min.css` only: grid and container, no typography or components |
| `tailwind` | `col-span-12 md:col-span-6 lg:col-span-4` in a `grid grid-cols-12` | sm 640, md 768, lg 1024, xl 1280, 2xl 1536 | generated by Tailwind at build time from the classes used |

- Both have 12 columns, breakpoints by minimum width, and are known by every front-end
  developer, so themes can be written with the framework they already know.
- The theme picks the adapter (`theme.json`, `"grid": "bootstrap"`); a site never has to.
- Rare, advanced cases: a theme changes the framework's breakpoints or container widths
  (`"grid": { "use": "bootstrap", "breakpoints": { "xl": "1280px" } }`); the adapter
  regenerates the CSS with those values.
- The author UI shows the adapter's breakpoints as its device widths, so what an author
  sees is what the framework does.
- How a component arranges its own content (image beside or above the text) is chosen
  by the author with the style system (§6a).

### Saving

There is no Save button. Releasing a resize handle writes the new spans at once (a short
debounce groups quick drags): to the `layout` tab of the page's settings Sheet in page
layout mode, to the `layout` tab of the template's Sheet in template mode. Undo works on the last changes
and Drive's revision history keeps the rest. Only spans that differ from the default are
written, so a page nobody resized has no layout at all.

The `component_id` column holds the components' stable identities in the Doc (§4); in a
template, the name of each structure component.

## 6a. Component settings: style system, custom class, element, element id

Besides its fields (content, in the Doc), every component placed on a page or a template
has a few **settings**, kept with its layout in the same row of the `layout` tab, never
in the Doc:

| Setting | What | Who sets it |
|---|---|---|
| `element_id` | the HTML `id` of the component, e.g. a link target (`/about/#team`) | editors |
| `element` | the HTML element of a container: `div`, `section`, `article`, `aside`, `nav` | template authors |
| `custom_class` | extra CSS classes, free text | template authors (advanced) |

- **Style system**: the variations a component offers are part of its definition (code,
  or the theme's manifest for a theme's styles), each with a label and a CSS class. Using
  a component, the editor says in the Doc whether it uses a variation, as today: `hero
  (dark)`. A variation the component does not define warns. Locked components of a
  template take theirs in the `variants` column of `structure`.
- The style system replaces the theme's site-wide options: a sticky header is the
  `sticky` variation of the header fragment in the template, and each template may
  choose.
- **Container**, as AEM's container component: a component that holds others, with its
  own 12 columns, so containers nest (a two-column band inside `main`). Its settings add
  `element`, a `background` colour chosen from the theme's colours (an attribute of the
  container, not a style); its children always follow its 12-column grid.
- In a page Doc a container is the one-cell table with its name (§9); its settings and
  children's layout are in the page's settings Sheet like any other component.

## 6b. Components

- Components stay as they are today: the same tables in the Doc, the same folders,
  markup, CSS and code.
- Field names are internal and in English. The author UI shows labels in each author's
  own language, a preference of each person, unrelated to the site's languages.
- A theme may bring its own components (`components/<name>/`) and the texts their
  templates show (`{{ 'key' | t }}`), in `locales/<language>.json`: the page's language,
  else its base language, else English.
- An image field also takes a link to a file of `content/assets`, or its name.

## 6c. Extra CSS and JS, and integrations

For what a site adds on top of its theme, such as a third-party search, analytics or a
chat. Not for overriding the theme.

- **Integrations** (in git): a module of SeedPage that the site switches on in
  `conf/integrations` with its key. None ships yet; the Sheet is read once the first one
  exists. Nothing is automatic: a cookie banner, when a site wants one, is a fragment.

- **Resources** (anything else): `conf/resources` lists external addresses and where
  each loads, comma separated: `**` for every page, a path pattern (`/contact/**`) or
  `template:<name>`. Patterns follow glob: `*` is one level (`/blog/*`), `**` any depth
  (`/blog/**`), so `**` alone is every page. An empty `where` loads nowhere and warns. A page matching several
  contexts gets the address once. SeedPage opens the CSP for the hosts listed. No code
  files in Drive.

  | address | where |
  |---|---|
  | https://cdn.addsearch.com/v5/addsearch-ui.min.js | ** |
  | https://maps.example.com/maps.js | /contact/**, template:store |

- The site's own code (an init script, extra CSS) lives in git, in the site's theme or a
  site layer extending it, like the site's components.

## 7. Site settings

`conf/site`, a Sheet with a `key | value` tab, ten keys, each with a default. Edited in
the author UI or in Sheets.

| Key | Meaning | Default |
|---|---|---|
| `name` | the site's name (title of pages, sharing) | the folder name |
| `domain` | where it is published (`https://senda.com`), for canonical links, sitemap and sharing | none (relative links) |
| `default_language` | the site's main language (`en`) | `en` |
| `other_languages` | the other languages it is published in (`pt-BR, es`) | none |
| `theme` | the look | `base` |
| `logo` | the logo image | `content/assets/logo.*` if present |
| `title_template` | the title in the browser tab and search results (`{title} · {site}`) | `{title} · {site}` |
| `default_og_image` | the link preview image of pages that have none | none |
| `container_mode` | how containers are marked in every page Doc: `simple` (markers only) or `nested` (each marker closed by `/name`), §9 | `simple` |
| `home_page` | the page `/` redirects to in a site with languages (`/en/`) | the home of `default_language` |

**Theme tokens**: the theme (git) gives every token its value (colours, fonts, sizes). A
site may override any of them in an optional `theme` tab of `conf/site`, which does not
exist by default:

| token | value |
|---|---|
| color-primary | #7a3e1d |

No site-level lists:
- **Texts** that no page holds ("Read more", "Search") come from SeedPage's catalogs, in
  every language, and from the theme. Changing them per site is rare; when it is needed
  it belongs to the theme, not to the site's settings.

Everything else from today's `site.config` moves to the theme, to templates, or away
(§10).

## 8. Author UI

A local web app (served by the existing local service) over the same Drive files. Its
design follows the AEM page editor (a reference, not an identical copy).

```text
┌──┬ Components ───┬ [Edit ▾] [Layout] [Preview]   phone · tablet · desktop ┐
│▣ │ filter        │ ───────────── page at the chosen breakpoint ────────── │
│⊞ │ Breadcrumb    │  ┌ component ┐  click → toolbar: edit dialog, move,    │
│≡ │ Fragment      │  │           │  delete                                 │
│  │ Image         │  └───────────┘                                         │
│  │ Links         │  ┌ container ───────────────────────────────┐          │
│  │ Navigation    │  │  Drag components here                    │          │
│  │ ...           │  └──────────────────────────────────────────┘          │
└──┴───────────────┴────────────────────────────────────────────────────────┘
```

- **Left side bar**: the components the template's containers allow, with a filter;
  dragged into a container on the page (a line shows where it lands). In nested mode
  it also offers `container`.
- **Top bar**: the modes **Edit** (components and their dialogs), **Layout** (resize
  components on the 12-column grid) and **Preview** (the page as published), and the
  breakpoint emulator (phone, tablet, desktop, each with its width).
- **Components on the page**: clicking one opens its toolbar; the dialog is built from
  the component's fields. In Layout mode a component has resize handles over the grid's
  columns; releasing one saves its span (§6).
- **Page properties**: a dialog with tabs (basic, social media) over the page's
  `properties` tab (§4).
- **New page**: an action in the top bar opens a dialog with the page's name (its slug),
  where it goes in the tree and its template (any template).
- **Templates** open in the same editor, with the same bars: Edit places the template's
  components and, in a container's dialog, unlocks it and picks its policy; Layout sets
  the spans every page of the template starts from. *(implementation)* The first version
  edits a template as its structure (components, parent, editable, policy, element,
  fragment, variations) and columns per breakpoint, in one dialog.
- *(implementation)* Text between components (paragraphs, the Heading 1) is a Text
  component: the editor names it as it names tables (a `cms:<id>` range around its
  paragraphs), so it is laid out like any other; its words are edited and it is moved in
  Google Docs ("Edit in Google Docs"). A component with an image is moved in Docs too,
  since an image in a Doc cannot be put back through the API.
- *(implementation)* What a field points to on the site (a page, a fragment, the page a
  new one goes under) is picked in a window that walks the tree a level at a time, with a
  filter across all of it, never from one long list.
- *(implementation)* Served at `http://author.<site>.localhost:<port>/` behind the
  site's preview key (editors at `/editor.html/<page>` and `/template.html/<name>`, files
  and API under `/seedpage/`), apart from the preview's address so no script of the site reaches
  it; the render it edits loads no outside script. Changes must come from that address as JSON. `npm run
  author:demo` opens it on the demo site in memory.
- Every change is written to Drive at once: Docs for content, Sheets for structure and
  layout. Drive stays the only store, SeedPage's database.
- Editing the Doc in Google Docs keeps working; the preview follows through the watcher.
- Builds on `docs/design/in-context-editing.md`, which already covers source maps, the
  edit API, revision checks and the limits of the Docs API.

## 9. Open decisions

- **More than one container in a page Doc**: a one-cell table with the container's
  name (its `component_id` in the template) starts its content (`sidebar`); the author UI
  inserts it. Nothing is automatic: every editable container of the template needs its
  marker in the Doc, even when the template has only one. Content before any marker, a
  missing marker, or a name that is not an editable container of the template warns, and
  that content is not shown anywhere. The Chrome extension shows these warnings in the
  Doc and offers the fixes (insert the missing markers, rename or remove a wrong one);
  it changes the Doc only when the editor picks a fix.
- **Containers nested inside a page Doc**: a Doc is a flat list. The mode is an explicit
  setting of the site (`container_mode` in `conf/site`, §7), never guessed from the Doc.
  - **Simple**: no closing markers. A container runs until the next container marker or the end of
    the Doc; one level. A closing marker in a simple-mode Doc warns.
  - **Nested**: every container must be closed by a one-cell table with its name after a slash (`main` … `/main`, `box` … `/box`), as in HTML, and
    containers nest to any depth.
  - Nothing is fixed automatically: a missing or extra closing marker warns, names the container
    and is not repaired by SeedPage. The author UI never switches the mode on its own.
  - The Chrome extension checks the Doc against the mode and the template, shows each
    problem where it is (the line or block in the Doc), and guides the editor: it offers
    to insert the missing opening or closing markers, applied only when the editor picks
    them. *(implementation)* The service answers `GET /v1/check` and `POST /v1/check/fix`
    (`doc-check.js`, `doc-checks.js`); the fix is written with the person's sign-in.
- **Basic tier without the author UI**: what an admin can still do by hand in Drive
  (choose a template per page, at least).

## 10. From today's model

| Today | Becomes |
|---|---|
| `site.config`, 11 tabs | `conf/site` Sheet, 10 keys (`npm run migrate` converts a v0 site in place; run again, it finishes) |
| `language` and `languages` | `default_language` and `other_languages` |
| `redirects` tab | removed |
| `content/drafts/` and `--draft` builds | removed: preview is Drive itself |
| page `styles` and `scripts` keys | removed: code only in git |
| page `image` key | `og_image`: the image of the link preview; else the page's first image component; else the site's `default_og_image` |
| page `published` key | `date`: the content's own date (shown and used to sort lists); empty means the Doc's last change |
| page `author` key (byline, `page-author`) | removed: a person's profile is a fragment placed on the page with a fragment component |
| `messages` tab | SeedPage catalogs and the theme |
| `header`, `footer` keys | locked fragments in the template structure |
| `theme-options` tab, theme `options` (e.g. header sticky) | removed: the component's variations (style system), chosen where it is placed (the header's in the template) |
| `theme` tab (token values) | optional `theme` tab of `conf/site`, absent by default |
| `grid`, `breakpoints` tabs, grid presets, own grid CSS | a CSS framework grid (Bootstrap by default, Tailwind), chosen by the theme |
| `components` tab, `conf/components/`, flat `.liquid` names | components live in git (core, commons, theme) |
| `resources` tab and folder (Drive files only) | `conf/resources` Sheet: external addresses only; code in git |
| integrations (designed, not built) | `conf/integrations` Sheet, modules in git; none yet |
| `robots` tab, generated `robots.txt` | no `robots` tab; `noindex` is per page. Since 2026-12-02 (feature 066, owner's decision) a live site at the root of its domain gets a generated `robots.txt` that allows everything and names the sitemap; previews keep the closed one |
| machine translation (desktop) | removed for now |
| `page-author`, `byline`, `page-image` components | removed with the `author` and `image` keys |
| `metadata` tab (rules by path), `metadata` table in the Doc | page properties only, no inheritance |
| page `type` key | removed: `og:type` is `website` for `index` pages, `article` for the others |
| template Docs with a `template-metadata` table, per language | templates in `conf/templates/`, no language |
| layout Sheets (`width-md`, `order-md`) | template and page layout, 12 columns |
| `section-metadata`, horizontal rules as regions | containers |
| menu written by hand in the header, once per language | menu from the page tree; `links` for hand-made lists |
| config words in several languages, `editor_language` | English names inside; labels in each author's language |
| compatibility paths (flat folders, headerless tabs, old columns) | removed |

Out of scope for now: translations (machine translation, translation memory, the
`translation` key).

Kept: parsing Docs into components, the component code and markup, render, themes and
tokens, languages of pages, fragments and collections, translations, preview, publish.

## 11. Steps

1. Agree on this document. Done.
2. Core on the fake Drive: pages without metadata, templates with structure, locks and
   containers, 12-column layout, defaults; the old paths deleted; starters converted.
   Done.
3. Author UI: preview at device widths, components outlined, Edit (dialogs, side bar,
   drag and drop), Layout (resize, hide), Preview, page properties, new pages, templates.
   Done (first version).
4. Still to do: converting existing sites in Drive (Senda) to this model; trying named
   ranges and the writes on a real site.
