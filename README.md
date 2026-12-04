<p align="center"><img src="author/logo.svg" width="72" alt=""></p>

# SeedPage

**A CMS with nothing to hack.** SeedPage turns pages written in its own editor, or in Google
Docs, into a static website: plain HTML served from GitHub Pages or Cloudflare Pages. The
site lives on GitHub, in a folder, or on Google Drive, as you choose. No server, no database, no login page, no plugins to patch, no hosting bill. Every starter site
scores 100 on Lighthouse.

Website: [seedpage.uk](https://seedpage.uk) · Questions and ideas:
[Discussions](https://github.com/concriz-group/seedpage/discussions) · License: [MIT](LICENSE)

![The SeedPage editor](docs/images/editor.webp)

## Start

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/concriz-group/seedpage.git
cd seedpage
npm install
npm start
```

Starter sites, each a repository of its own to clone or fork, with its live demo
(all at [demo.seedpage.uk](https://demo.seedpage.uk/)):

| Kind | Demo | Repository |
|---|---|---|
| Barbershop or beauty salon | [Navalha](https://barber.demo.seedpage.uk/) | [seedpage-starter-barber](https://github.com/concriz-group/seedpage-starter-barber) |
| Blog or magazine | [Field Notes](https://blog.demo.seedpage.uk/) | [seedpage-starter-blog](https://github.com/concriz-group/seedpage-starter-blog) |
| Office or consultancy | [Clear Accounts](https://business.demo.seedpage.uk/) | [seedpage-starter-business](https://github.com/concriz-group/seedpage-starter-business) |
| Digital menu for a QR code | [Folha](https://menu.demo.seedpage.uk/) | [seedpage-starter-menu](https://github.com/concriz-group/seedpage-starter-menu) |
| Non-profit or community project | [Rio Vivo](https://ngo.demo.seedpage.uk/) | [seedpage-starter-ngo](https://github.com/concriz-group/seedpage-starter-ngo) |
| Portfolio | [Studio Norte](https://portfolio.demo.seedpage.uk/) | [seedpage-starter-portfolio](https://github.com/concriz-group/seedpage-starter-portfolio) |
| Software product or app | [Orbit](https://product.demo.seedpage.uk/) | [seedpage-starter-product](https://github.com/concriz-group/seedpage-starter-product) |
| Restaurant or café | [Bistro Verde](https://restaurant.demo.seedpage.uk/) | [seedpage-starter-restaurant](https://github.com/concriz-group/seedpage-starter-restaurant) |
| Small shop | [Barro Studio](https://shop.demo.seedpage.uk/) | [seedpage-starter-shop](https://github.com/concriz-group/seedpage-starter-shop) |
| Yoga studio, clinic or therapist | [Ama Studio](https://wellness.demo.seedpage.uk/) | [seedpage-starter-wellness](https://github.com/concriz-group/seedpage-starter-wellness) |

SeedPage opens in your browser. Choose a starter (restaurant, shop, blog, portfolio and
more), keep the site on Google Drive, on GitHub or in a folder, write its pages, and press
Publish. On macOS, Windows and Linux you can also double-click `start.command`,
`start.bat` or `start.sh`.

- Pages are made of components (hero, cards, gallery, form, list of pages...), edited in
  SeedPage's editor or in Google Docs; configuration lives in Google Sheets or JSON files.
- The site is built into static HTML with responsive images, a sitemap, structured data and
  a strict Content Security Policy, in several languages if you want.
- AI agents can work on a site through SeedPage's MCP bridge.

## Inspiration

SeedPage borrows ideas from Adobe Experience Manager, Adobe Edge Delivery Services and
OpenText: pages built from components, templates and layouts, authoring in documents,
static delivery from a CDN. It is an independent project: no code, design or trademark of
theirs is used, and it has no affiliation with Adobe or OpenText.

## Contributing and security

Read [CONTRIBUTING.md](CONTRIBUTING.md) before a pull request; report a vulnerability as
described in [SECURITY.md](SECURITY.md), never in a public issue.

## For developers

SeedPage (brand in
[`docs/design/brand.md`](docs/design/brand.md)) is a CMS whose site store is a folder of
readable files, a GitHub repository or Google Drive, behind one interface
([`docs/design/storage.md`](docs/design/storage.md)). A page holds only components: a JSON
file, or a Google Doc on Drive; configuration is JSON files or Google Sheets. The site is
built into static HTML published on GitHub Pages (or Cloudflare Pages). Pages are edited in
the author interface (a local web app over the same store) or, on Drive, directly in
Google Docs.

The model (templates, containers, layout, page settings, site settings) is described in
[`docs/design/core-model.md`](docs/design/core-model.md).

```bash
npm test               # unit and integration tests, no network
npm run test:coverage  # the same, with the coverage gate (90% lines, branches, functions)
npm run build:demo     # full build of the demo site into ./dist
npm run author:demo    # the author interface on the demo site, in memory (prints its address)
npm run author:demo -- --starter restaurant   # the same on a starter kept as a folder of files
npm run library -- --theme senda --out dist/library   # the component library
npm run starters -- --out dist/starters               # the starter sites gallery
npm run wizard         # the setup wizard in the browser
npm start              # SeedPage on this computer, in your browser (as AEM's quickstart)
                       # or double-click start.command (macOS), start.bat (Windows), start.sh (Linux);
                       # settings of this computer in seedpage.env (see seedpage.env.example)
node src/build-site.js --root <folderId> --out dist  # a site from the real Drive
node src/build-site.js --folder <dir> --out dist     # a site kept in a folder or a Git checkout
npm run migrate -- --root <folderId>                  # convert a site made before this model
```

## Google access

Each installation (a person, a company, a client) uses **its own Google Cloud project**;
no service of ours sits between SeedPage and Drive. SeedPage reads and writes as whoever
signs in, so Drive's sharing decides what each person sees and may change (a viewer of
the site folder can read, an editor can write).

Once per installation:

1. In [Google Cloud](https://console.cloud.google.com/), create a project and enable the
   Google Drive, Google Docs and Google Sheets APIs.
2. OAuth consent screen: **Internal** on Google Workspace (no warning, sign-ins do not
   expire); on a personal Gmail, **External** and then **Publish app** without asking for
   verification (Google shows "unverified app" once, up to 100 people; leaving it in
   *Testing* makes sign-ins expire every 7 days).
3. Credentials → Create OAuth client → **Desktop app**, download its JSON, then:

```bash
npm run google -- client --file ~/Downloads/client_secret_….json
npm run google -- login        # each person, with their own Google account
```

The client file may be given to everyone in the team: Google treats a Desktop app's
secret as public. `SEEDPAGE_GOOGLE_ACCESS=service-account` is the other way, for CI
publishing (keyless with Workload Identity Federation). The Apps Script connector of
earlier versions was removed (2026-11-21): it was too slow.

## A site in Drive

```text
<site>/
  conf/                    site admins
    site                   site settings (Sheet: site, optional theme tab)
    policies               components each container takes (Sheet, optional)
    resources              external CSS/JS and where each loads (Sheet, optional)
    templates/             one Sheet per template: template, structure, layout tabs
  content/                 editors (its sharing decides who may publish)
    pages/                 Docs; the folder tree is the address tree (index = the folder)
    page-settings/         same tree as pages/: properties and layout of each page
    tags                   the site's tags (Sheet, optional): slug, title, a title per language
    fragments/             shared Docs (header, footer, a promotion)
    fragment-settings/     same tree as fragments/: their layout
    assets/                images and files
    data/                  collections (Sheets or JSON)
```

- **Pages** are Docs with components only: text, and tables named by their first cell
  (`hero (dark)`; the parentheses are the component's variations). The title is the
  Doc's Heading 1; its name is the address.
- **Templates** frame every page made from them: locked components and the editable
  containers pages write into. A page Doc marks each container with a one-cell table
  (`main`); with `container_mode` `nested`, containers close with `/main` and pages
  may group components in their own `container` … `/container`.
- **Layout**: every component spans 12 columns by default; spans and hidden
  breakpoints are kept per component in the `layout` tab of the page's (or template's)
  settings, and rendered with the grid of the theme's CSS framework (Bootstrap by
  default, Tailwind).
- **Identity**: each component table has a named range `cms:<id>`; its layout row uses
  that id. The author interface names tables it has not identified yet.
- **Languages**: a site has none, or one folder per language in `pages/`,
  `page-settings/`, `fragments/` and `data/`, published under `/<language>/`.

## The author interface

It starts at the **list of sites**, `http://author.localhost:8787/`, behind a key of its
own: each site opens its console, and **Create site** makes one
from a starter (the setup wizard, inside the list). `npm start` starts the service on
this computer and opens the person's own browser at the list, as AEM's quickstart: the
console, the editors, Google Docs and Drive all open in that browser, an editor in the
same tab (Cmd or Ctrl for another), and the list shows that SeedPage is running, with
**Shut down** (or Ctrl+C in the window that started it). It replaced an Electron
application with windows of its own (decided 2026-11-17).

Each site's console is served at `http://author.<site>.localhost:8787/`, behind the site's
preview key; "All sites" goes back to the list. It reads and writes the site
as the person signed in (see Google access). It has its own address, apart from the
preview's (`http://<site>.localhost:8787/`), so the site's scripts (the theme's and the
outside ones of `conf/resources`) cannot reach it, and its render in the editor loads no
outside script. Its files and API are under `/seedpage/`, a path no page can take; an editor's
old address on the preview opens on the new one.

- **Console** (`/`): the site's page tree (open a page, its properties, a new
  page), its templates and its fragments (in folders, made and browsed one level at a time), each opened in its own editor window, and its
  tags (a slug that never changes, a title, a title per language; pages tick them in their
  properties, a list of pages filters by one and the ones under it).
- **Fragment editor** (`/fragment.html/<key>`): the page editor on a fragment, whose Doc is one
  open container (`src/fragment-target.js`); a fragment on a page or template opens it from
  its toolbar.
- **Page editor**: components from the side panel dragged into the page's open containers,
  the page's content tree, a toolbar on each component (a dialog by the component's form:
  its fields, a list of items only for lists, options and styles apart), page properties,
  and its template opened in the template editor. Layout mode resizes components at an
  emulated device (phone, tablet, desktop); Preview shows the page as published.
- **Template editor**: the template drawn as the page it frames, composed by dragging
  containers, fragments and components onto it, each container locked (the same on every
  page) or open to pages with its padlock; columns resized in Layout.
- **Publish** (top bar of the console and the page editor, feature 033): builds the site
  from Drive and puts it on the person's GitHub Pages, the steps shown as they happen. The
  first time it says what it makes (a repository, a github.io address) and waits for a yes;
  after that one press publishes. The same path as "Publish again" in the list of sites
  (`src/publish-routes.js`, `author/publish.js`).
- Preferences are in the user menu: the interface's language, and **Show advanced options**
  (off by default, kept on this computer). Off, the console and the page editor hide what is
  for whoever builds the site: Templates, the Layout mode, Edit template, Open in Google
  Docs or Sheets, the settings' Advanced group and the connection for external agents.

- **AI** (`#agents`): a chat with an AI for the person editing (below), with their own
  provider key; under it, for technical people, connecting the AI agent they already use
  (Claude Code, Claude Desktop, Codex, Gemini CLI, Antigravity, any MCP client) to
  SeedPage's MCP server.

Every change is written to Drive at once (Docs API requests for the Doc, Sheet tabs for
settings) and the page is rendered again. Docs keep working in Google Docs. The Chrome
extension of earlier versions (a toolbar in Docs) was removed on 2026-11-21: the console
edits and publishes.

## AI in the console

The console's **AI** page is a chat for the person editing (`specs/032-console-ai-chat/`).
Each person picks a provider and pastes their own key once (the page shows where to make
it and **Test and save**): Anthropic (`@anthropic-ai/sdk`, Claude Opus 5.5 by default,
Sonnet or Haiku to spend less), OpenAI, Google Gemini or OpenRouter (one adapter over their
chat-completions endpoints, models listed from the key), or, for technical people,
Anthropic through this computer's `ant auth login` with no key kept. Keys and the chosen
model per provider stay in `<SeedPage home>/workspace/ai.json`, readable by them only, and are
never sent to the page, Drive or the published site. The AI reads the site with the MCP tools' read tools and changes it only by
`propose_plan`: the panel shows the plan's steps in plain words with **Apply** and
**Cancel**; on Apply the steps run in order through the same tool table as MCP (pages,
components, layout, properties, translations, settings, tags, fragments, templates), each
with its result, and the AI reports. Conversations stay per site in
`<SeedPage home>/workspace/chats/`. The AI never publishes and never changes code; the published
site has no AI in it.

## AI agents (MCP)

SeedPage on this computer is also an MCP server, so a person's own AI agent, with its own
subscription, can make the changes they ask for in its chat (`specs/031-ai-agents-mcp/`).
Off until turned on in the console's **AI** section, which shows the key and what to paste
in each agent. Its tools are the console's operations (`list_sites`, `get_site`,
`get_page`, `create_page`, `translate_page`, `insert_component`, `update_component`,
`move_component`, `set_layout`, `set_properties`, `move_page`, `get_template`,
`set_site_settings`, `save_tag`, `save_policy`, `create_fragment`, `set_template_container`,
`set_template_layout`, `remove_component`, `delete_page`, `delete_tag`),
under the same rules; components travel as named fields. Two ways in:

- `POST http://127.0.0.1:<port>/seedpage/mcp` with `Authorization: Bearer <key>` (Streamable
  HTTP, JSON answers); any `Origin` or a host name other than this computer's is refused.
- `node src/mcp-bridge.js` with `SEEDPAGE_HOME` set: a stdio server that relays to the running
  SeedPage, reading its port and key from the SeedPage home at every message.

Agents are told to plan first and wait for agreement; content and settings only, never
code. Every change stays in Drive's version history.

## Architecture

The core is pure (no Google APIs, filesystem or network); adapters are injected.

| module | responsibility |
|---|---|
| `discover-site.js` | the site's folders in Drive: conf Sheets, templates, page/fragment trees and their settings, assets, collections; the folder that decides rights |
| `sheet-tabs.js` | the two shapes of a configuration tab: `key \| value` and records |
| `site-settings.js` | `conf/site`: ten keys with defaults, the optional `theme` tab |
| `site-languages.js` | languages, each page's language and address inside it, alternates |
| `template-sheet.js` | a template's label, structure and layout, checked |
| `policies.js` | which components a container takes |
| `page-settings.js` | a page's (or fragment's) properties and layout |
| `layout-rows.js` | a `layout` tab: spans, hidden breakpoints and settings per component |
| `grid-adapters.js` | Bootstrap and Tailwind grids: breakpoints, column classes, grid CSS |
| `doc-content.js` | Docs API pieces: paragraphs as HTML, classified cells, component names |
| `doc-blocks.js` | a Doc as components in order, with named-range ids and positions, and its title |
| `containers.js` | a Doc's components split into the template's containers (simple or nested) |
| `compose.js` | template structure + page components + layout -> the page's node tree |
| `fragments.js` | fragment nodes filled with their Docs, nested, without cycles |
| `fragment-target.js` | a fragment edited and rendered like a page of one open container |
| `site-context.js` | what a build reads once: settings, theme, grid, components, policies, templates, languages, resources |
| `build-page.js` | one page from its Doc and settings to the tree to render |
| `pipeline.js` | the build: discover, plan, build pages, render, site files |
| `render-nodes.js`, `render.js`, `render-blocks.js` | the node tree on the grid, the page shell, components through the registry |
| `first-image.js`, `heading-outline.js` | page passes: the first image of the main content loaded at once, headings kept in outline order |
| `nodes.js` | walking and mapping a composed page |
| `nav-menu.js` | the `nav` component's menu from the page tree (title or manual order, depth) |
| `page-summary.js` | what menus, lists and teasers show of a page |
| `model-sheet.js`, `item-fields.js` | content models (`conf/models`) and an item's typed values (specs/037-content-types) |
| `item-pages.js`, `item-binding.js`, `item-lists.js` | items' detail pages under their channels' parents, item fields shown by a template's locked components, lists of items by field |
| `author-items.js` | the console's models and items: reads, create, save, move, translate, delete |
| `author-models.js` | content models made and changed in the console: the Sheet written, items and bindings following renamed or removed fields, the impact shown first |
| `collection-model.js` | a collection turned into a content type: a field per column, its type read from its values, an item per row in every language |
| `model-template.js` | a new content type's own template: the site's page template with its fields placed |
| `tags.js` | the site's tags (content/tags): slugs as a tree, a title per language, a tag found by its title |
| `head.js`, `site-head.js`, `seo-checks.js` | `<head>` tags, favicon (a default one with the site's initial), share image and logo, SEO warnings |
| `style-bundle.js` | a page's theme stylesheets joined into one file |
| `color-contrast.js` | WCAG contrast of two colors, and a color made readable on a background |
| `lighthouse-pages.js`, `lighthouse-results.js`, `static-host.js` | the Lighthouse check (`npm run lighthouse`, `scripts/lighthouse.js`): pages to measure, scores and failing audits, a folder served like a static host |
| `external-resources.js`, `csp.js` | `conf/resources` and the Content Security Policy |
| `site-files.js` | sitemap, robots.txt and the root redirect of a site with languages |
| `link-rules.js` | `nofollow` and `sponsored` on outgoing links, by site rules |
| `structured-data.js` | a page's schema.org data (JSON-LD): site, organization, article, breadcrumb trail |
| `cache.js` | incremental builds: what changed and what depends on it (files, summaries, and the addresses each page watches) |
| `cached-drive.js` | Docs and Sheets kept between builds, read again only when Drive shows them changed |
| `doc-edits.js`, `sheet-edits.js` | the author's changes as Docs API requests and Sheet rows |
| `author-read.js`, `author-write.js` | what the author interface reads and changes |
| `author-routes.js`, `author-files.js` | the author interface over HTTP, its files and texts |
| `translation.js`, `translation-files.js` | SeedPage translated into a language (the page `/translate`, docs/translating.md): rows by key, a draft in SeedPage home, the language's file installed or downloaded |
| `doc-check.js` | the checker of a Doc's containers and its fixes |
| `docs-fake.js` | the Docs API batchUpdate for tests |
| `migrate-doc.js`, `migrate-site.js`, `migrate.js` | converting a site made before this model (v0) in place |
| `drive-client.js` | the Drive contract (googleapis) and `FakeDrive` |
| `drive-site.js` | a site description as FakeDrive files (starters, tests, library) |
| `drive-store.js`, `files-store.js` | the site store (docs/design/storage.md): what the build and the author interface read and write of a site, in Google Drive or in a folder of readable files |
| `doc-pages.js`, `files-pages.js`, `files-drive.js` | a page's content changed in a Google Doc or in a page file; the files of a folder site made, moved and removed |
| `git-repo.js`, `json-merge.js`, `site-sync.js`, `outbox.js`, `sync-routes.js` | a folder site as a Git repository kept in step with GitHub: a commit per change, pushes through a SQLite outbox that survives restarts and waits out limits, pulls merged by component, conflicts settled in the console |
| `home-move.js` | SeedPage home made beside SeedPage (start.bat, before USERPROFILE was read) moved once to the person's folder, its sites' paths with it |
| `files-site.js` | a starter written as a folder site, and a site folder read back as a package (to move it into Drive) |
| `starter-files.js`, `starter-site.js`, `starter-languages.js`, `drive-writer.js` | starter packages, their languages, and writing one into Drive |
| `serve.js`, `build-*.js`, `preview-routes.js` | the service, previews and builds |
| `publish-routes.js`, `put-online.js`, `online-setup.js` | publishing from the console and the list of sites on the site's host (GitHub Pages or Cloudflare Pages), and switching host |
| `cloudflare.js`, `cloudflare-online.js`, `cloudflare-session.js` | Cloudflare's API (Pages projects, Direct Upload of only the files it lacks); a site's project, address and the free plan's limits; the Cloudflare token kept on this computer |
| `stream-answer.js` | answers that stream one JSON event per line (the AI chat, publishing) |
| `mcp-protocol.js`, `mcp-routes.js`, `mcp-tools.js`, `mcp-components.js`, `mcp-items.js` | the MCP server for AI agents: messages, HTTP, the tools over the console's operations, components and content items as fields |
| `agent-access.js`, `mcp-bridge.js` | whether agents may connect and their key; the stdio bridge to the running SeedPage |
| `ai-chat.js`, `ai-routes.js`, `ai-provider-anthropic.js`, `ai-provider-openai.js`, `ai-settings.js`, `chat-store.js` | the console's AI chat: the conversation loop with plans to apply, its API, the providers (Anthropic; OpenAI, Gemini, OpenRouter), the person's keys and models, the conversations |
| `components/*` | one module per component plus its Liquid markup; `index.js` is the registry |
| `themes.js`, `theme-*.js`, `site-theme.js` | theme folders, manifests (tokens, variants, grid), published files |

`author/` holds the author interface (plain JavaScript, no build step); `starters/` the
starter sites (barbershop, blog, small business, QR menu, non-profit, portfolio, software product, restaurant, shop, wellness studio), each with its own theme and, when it has
them, free photos in `images/` (credited in its `starter.json`); `themes/` the themes: `base`
(the neutral floor), `clean` (a reading width, the logo and the menu on one line, a quiet
footer), `ledger` (the professional office starter: a serif, linen and deep green bands,
a cover photo), `bistro` (the restaurant starter: airy and art deco, white and sage with gold line work,
Marcellus and Jost; variants `hero (panel)`, `separator (frieze)`, `title (statement)`,
`title (eyebrow)`, `gallery (pair)`, `image (wide)`, `table (menu)`, `facts (hours)`,
`cards (tiles)`, `quote (centered)`), `journal` (the blog starter: a printed magazine, a
masthead between rules, Playfair Display and Source Serif, one red; variants `list-pages (lead)`,
`list-pages (compact)`, `title (rule)`, `title (tagline)`, `separator (double)`, `quote (pull)`,
`cta (boxed)`, `profiles (inline)`; articles get a lead in italics and a drop cap), `atelier`
(the portfolio starter: dark, large type, Space Grotesk and Manrope, one orange; variants
`title (display)`, `list-pages (projects)`, `facts (index)`, `facts (specs)`, `gallery (stack)`,
`cta (giant)`), `clay` (the shop starter: sand and terracotta, Young Serif and DM Sans, a notice
bar, photos in arches; variants `hero (arch)`, `title (strip)`, `title (center)`, `columns (steps)`,
`products (featured)`), `canteen` (the QR menu starter: a menu read on a phone at the table,
Bricolage Grotesque and Figtree, white sheets on a warm page, one lime accent; variants `hero (poster)`,
`hero (short)`, `cards (posters)`, `dishes (sheet)`, `dishes (night)`, `nav (chips)`), `current` (the non-profit starter: river teal and sun yellow,
Outfit and Nunito Sans, waves where the colour changes, photos in rounded stone shapes; variants
`hero (current)`, `title (lead)`, `facts (impact)`, `facts (river)`, `cta (river)`, `cards (programs)`,
`cards (actions)`, `quote (story)`, `teaser (side)`, `products (tiers)` for donation amounts),
`launch` (the software product starter: Inter on white, a dark cover with the product's screen in a
window, feature tiles, screens beside their words; variants `hero (product)`, `title (eyebrow)`,
`cards (features)`, `columns (showcase)`, `products (tiers)`, `quote (big)`), `seedpage` (the SeedPage
website's own: `launch` in the logo's green, a forest cover with a field of dots, the logo's folded page on
feature tiles),
`serene` (the wellness studio starter: lilac and plum on warm milk, Fraunces and Albert Sans, a frosted
panel on the cover photo, photos in pills; variants `hero (glass)`, `title (breathe)`, `cards (pills)`,
`cards (team)`, `schedule (week)`, `products (plans)`, `quote (soft)`), `brass` (the barbershop starter:
navy and brass on bone, Zilla Slab and Karla, black and white photos on a brass block, a scissors
ornament over section titles; variants `hero (barber)`, `title (ornament)`, `facts (rating)`,
`facts (week)`, `cards (frames)`, `cards (reviews)`, `cards (barbers)`, `dishes (prices)`,
`products (shelf)`) and `senda`. The `schedule`
component is a weekly timetable: rows from a collection (day, time, class, detail, tag, booking link)
grouped by day. The `dishes` component is a menu card or a price list: rows from a collection (section, name,
description, price, tags, an optional link to order or book) grouped by section, tags such as new or vegan shown as badges and diet
marks with a legend, and with `index` links to its sections. The `products` component is a shop window: rows from a
collection (name, price, description, image, a payment-page link) and, with a `whatsapp` number, a
button that opens a chat about the product; the site sells nothing itself. `clean` brings the variants every
starter theme shares: `hero (cover)`, `facts (stats)`, `cards (quotes)`, `nav (last-button)`,
`fragment (dark)`, `image (wide)`, `band-dark`, `band-soft`, `band-accent`.

## Rules

Engineering rules (design, TDD and coverage, language, security, commits) are in
[`.specify/memory/constitution.md`](.specify/memory/constitution.md). Runtime guidance
is in [`CLAUDE.md`](CLAUDE.md).
