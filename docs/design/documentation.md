# Documentation plan (seedpage.uk/docs)

Status: plan, 2026-12-02, revised the same day. The owner asked for documentation "in the
smallest detail, of every thing and every process": every screen, every dialog, every
field, every format (with a large section for Google Docs and Sheets), every component, how
to create and extend one, how to add a CSS rule, what the AI can do and how to set its key.
The reference points are Adobe Experience League and the AEM component catalog. The 7
overview pages live today become the skeleton of this.

## 1. Principles

- **One subject per page, one task per how-to.** A long subject is a section of pages.
- **Every screen and every dialog has its own page** (an "annotated screen", §3): a
  screenshot with numbered marks and a table saying what each numbered part is, what it
  does, when it is disabled or hidden (advanced options), and which how-tos use it.
- **Every process step by step**, from where it starts (screen, button) to how to tell it
  worked, a screenshot for each step that changes the screen, then what can go wrong.
- **Every field of every form explained**: what it holds, format, default, limits, the
  warning it can raise, an example.
- **Every format documented to the byte**: page files (JSON), Google Docs pages, every
  Sheet tab, every settings file, with a full example and each column or key explained.
- **Generated where the product knows the answer** (components, fields, variants, settings,
  properties, warnings, MCP tools, CLI commands, visitor texts, interface texts), checked
  in CI so it cannot drift. Hand-written text explains why, when and how.
- **Only what exists.** Designed but unbuilt features (forms, governance roles) are not
  documented as working.
- **English first.** Every page is written in English now; pt-BR and es come later, in a
  separate task, as translations of the finished pages (same pages, English slugs).
- **Made with SeedPage** on the `docs` template; Lighthouse 100, no build warning, no
  broken link or anchor, on every page.

## 2. Structure

Counts are pages in English. About 230 in all.

### 2.1 Getting started (8)
- What SeedPage is: static output, no server, where content lives, who it is for, compared
  with a hosted CMS (WordPress) and with AEM / EDS (the ideas taken, nothing copied).
- How it works: a change from the editor to the visitor (store, build, host), one diagram.
- Install on macOS, on Windows, on Linux: Node, download or clone, first start, the start
  files (`start.command`, `start.bat`, `start.sh`), stopping (Shut down, Ctrl+C).
- SeedPage home: the folder SeedPage keeps on the computer (sites, workspace, keys, chats,
  outbox), `SEEDPAGE_HOME`, `seedpage.env`, backups.
- Updating SeedPage; uninstalling.

### 2.2 Tutorials (8)
Each with the time it takes, every screen on the way, and the result to check.
1. Your first site (starter, edit the home, publish on GitHub Pages).
2. A site on Google Drive, edited in Google Docs.
3. A site in three languages (add languages, translate with the AI, review, switcher).
4. Your own domain (DNS at Cloudflare, HTTPS).
5. A blog: articles, dates, tags, a list of articles, the article template.
6. A menu or price list from a data collection.
7. Your first component (folder, fields, Liquid, CSS, used on a page, in the library).
8. Your own theme (extend `clean`: tokens, fonts, a variant, contrast).

### 2.3 The list of sites and the setup wizard (16)
Annotated screens and processes of `npm start`'s first screen:
- The list of sites (annotated): each site's card, where it lives, its host, address,
  last publish, the account menu, running indicator, Shut down.
- Signing in (Google, GitHub) from the list; who is signed in; signing out.
- Create site, the wizard, one page per step (annotated): starter gallery; customize
  (name, language, other languages, translate link, where it lives: this computer / GitHub /
  Google Drive; private or public; the GitHub owner; sources and pages repositories and
  why there are two; colour palette; logo later); progress (each step and its errors);
  done (edit, open, folder, put online, another).
- Add an existing site (a folder; a GitHub repository).
- Move a site: to GitHub, to Google Drive (what moves, history, the code sign-in).
- Remove a site: remove from the list, delete (folder, repository, Drive), the 30-day
  bin, restore, delete for good.
- Errors of the list and the wizard (generated from `wizard.error.*` and
  `author.error.*`), each with what to do.

### 2.4 The console (40)
One annotated page per view, then its processes.
- **Tour of the console**: top bar (site, sync state, Publish, user menu: language,
  advanced options), the side menu of views, what advanced options show.
- **Pages** (annotated): the tree; open; New page (dialog: title, address, template,
  where); properties (dialog, every property: title, description, share image, template,
  date, tags, hide in navigation, noindex, canonical); move, copy, rename, delete; missing
  translations; warnings of a page.
- **Templates** (annotated, advanced): list; new template (blank or copy); delete; what
  uses a template; open in the template editor.
- **Fragments** (annotated): folders; new fragment; header and footer; where a fragment is
  used; delete; open in the fragment editor.
- **Tags** (annotated): the tag tree; new tag (slug that never changes, title, title per
  language); move; delete; how lists filter by tag.
- **Assets, the DAM** (annotated): folders; upload (formats, sizes, names); choose and
  replace; image descriptions; what SeedPage makes of an image (sizes, WebP/AVIF, lazy
  loading, the first image loaded at once); files to download; delete and what breaks.
- **Content: content types and items** (annotated): what a content type is; the model
  editor (every field type: text, rich text, image, link, date, date and time, number,
  yes/no, option, tags, item reference; required; labels per language; roles); channels
  and detail pages; create, edit, move, translate, delete an item; lists of items;
  a collection turned into a content type; the impact shown before a model change.
- **Data: collections** (annotated): what a collection is (menu, timetable, products);
  create one; edit rows; long columns; image columns; which components read it.
- **Settings** (annotated, one page per group): General (name, address, title template,
  logo, share image, home page); Languages (default, others, add, remove and what
  leaving means); Look (theme, palette); Advanced (container mode, generator tag);
  Search engines (nofollow and sponsored links); Publishing (where, change destination);
  opening the settings Sheet.
- **AI** (annotated): see §2.9.
- **Sync** (annotated, GitHub sites): state, pending changes, outbox, conflicts screen
  (ours, theirs, per component), working offline.

### 2.5 The page editor (30)
- **Tour of the editor** (annotated): top bar, components panel, content tree, canvas,
  modes (Edit, Layout, Preview), device switcher, Open in Google Docs, Edit template.
- **Components panel**: groups, search, what a container accepts (policies), drag and drop
  into a container, drop markers.
- **The component toolbar**: edit, move, duplicate, remove, select parent, open fragment.
- **The component dialog** (annotated), one page per field kind: text; rich text and its
  marks (`## heading`, `- bullet`, `[text](address)`, bold); link (text, address, choose a
  page or fragment, open); image (choose from assets, upload, from Docs, description); option
  and choice lists; list (items); code; fields filled from a linked page (teaser: from the
  page or written here); variants and styles tab; required fields and errors.
- **Text between components**: headings, paragraphs, lists, links, bold.
- **Containers**: the page's open containers, a container of its own (nested mode).
- **Layout mode** (annotated): devices (phone, tablet, desktop, and their breakpoints);
  resize columns by dragging (spans 1 to 12); offsets; hide on a device; reset; what the
  layout cannot do (a style arranges inside the box; widths only here); container widths
  (reading, band, full).
- **Preview** and the page as published; preview addresses (`<site>.localhost:8787`).
- **Page properties** from the editor; warnings panel; history and undo.
- **The fragment editor** (annotated): the fragment as a page of one container; header,
  footer; languages.
- **The template editor** (annotated): the template drawn as a page; adding containers,
  fragments and locked components; the padlock (locked or open to pages); element (main,
  aside, header...); policies of a container (which components it accepts); resizing
  columns in Layout; widths; what changes for existing pages; templates of content types.
- **Translate a page** (annotated): side by side, by component; with the AI; marking done.

### 2.6 Publishing (14)
- What publishing does (build, upload, the host); what visitors receive.
- **GitHub Pages** (annotated dialog): the first time (sign in with a code, what is
  created, the yes), publishing again, the github.io address, private sources and public
  pages, organisations, the steps shown and their errors.
- **Cloudflare Pages** (annotated): the API token, step by step on Cloudflare's screens,
  the account choice, the pages.dev address, the free plan's limits, errors.
- **Changing destination** (GitHub to Cloudflare and back): what happens to the old address.
- **Own domain**: the domain setting; apex, www, subdomain; the DNS records SeedPage shows;
  at Cloudflare (screens), at other providers; HTTPS and the certificate (and when it
  does not start); a path in the address is not possible.
- Publishing from CI (service account, Workload Identity Federation).
- What is published: pages, images, sitemap, robots.txt, `_headers`, search index,
  structured data, CSP; checking with Lighthouse.

### 2.7 Google Drive, Docs and Sheets (35)
A section of its own, for sites kept on Google Drive.
- **Setup**: why your own Google Cloud project; creating it (every Google Cloud screen);
  enabling the Drive, Docs and Sheets APIs; consent screen (Internal on Workspace;
  External and Publish app on Gmail; the "unverified app" screen and the 100 people);
  the Desktop app OAuth client; `npm run google -- client` and `login`; giving the client to
  a team; signing out; the service account for CI.
- **The site folder in Drive**: `conf/` (admins) and `content/` (editors), every file and
  folder, what each one is; who may change what (Drive sharing decides; editors of
  `content/` publish); creating a site in Drive from a starter (`npm run google -- create`).
- **Writing a page in Google Docs**: the title (Heading 1); the name of the Doc is its
  address; `index` Docs; text and headings; **components as tables** (the first cell names
  the component); **variants in parentheses** (`hero (dark, wide)`); keyed rows
  (`key | value`) and rows in order; images in a cell (inline images, descriptions in
  Docs' alt text); links to pages and fragments (Doc links); lists in cells; empty cells.
- **Containers in a Doc**: `container_mode` simple (one-cell marker tables) and nested
  (`main` … `/main`, a page's own `container` … `/container`); what happens with a missing
  or unclosed container; the checker and its fixes.
- **Component identity**: the named range `cms:<id>`; why it matters (layout rows, edits
  from SeedPage); what happens when a table is copied or retyped in Docs.
- **One page per component in Docs**: the exact table to write for each of the 37
  components, generated (§2.8 links here).
- **Editing in Docs and in SeedPage on the same site**: what each writes, history in Drive,
  conflicts, refreshing.
- **Every Sheet and every tab**, with a full example and each column explained:
  `conf/site` (tabs `site`, `theme`); `conf/policies`; `conf/resources`; each template's
  Sheet (`template`, `structure`, `layout`); page settings (`properties`, `layout`);
  fragment settings; `content/tags`; `conf/models` (content types); data collections; the
  header row rule (`key | value` or a records header) and the warnings of a bad row.
- **Fragments in Docs**; **assets in Drive** (folders, images, sharing).
- **Moving a site from Drive** to a folder or GitHub, and back.
- **Troubleshooting** Google: sign-in expired, quota, a Doc SeedPage cannot read,
  permissions.

### 2.8 Component catalog (1 + 37, generated)
An overview by group (text 13, media 6, lists 8, navigation 7, layout 3), then one page per
component with these parts:
1. What it is for, when to use it, when not (and which component instead).
2. Live example in the site's theme; every variant live, and the theme's variants.
3. Every field: kind, required, what it does, hint, an example value.
4. In the editor: its dialog, annotated.
5. In Google Docs: the table to write, copyable.
6. In a page file: the JSON block.
7. Where its data comes from when it has a source (pages, collections, items, fragments).
8. Accessibility: landmarks, headings, keyboard, screen readers, reduced motion.
9. Visitor texts it uses (`site.*`) in each language.
10. Markup and classes: the generated HTML; `name`, `name__part`, `name--variant`.
11. Browser script: what it adds, and how the component works without it.
12. Warnings it can raise and how to fix them.
13. Extending it: files to override, its Liquid parts, a derived component, theme variants.
14. Related components.

### 2.9 AI (14)
- What the AI can do in SeedPage, with examples by task: write and rewrite pages, create
  pages from a description, build a page from a list of components, translate a page or
  the whole site, fill a collection, create content types and items, tag pages, write
  image descriptions, fix warnings, change settings, templates and fragments. What it
  never does (code, publishing).
- **The chat in the console** (annotated): choosing a provider; **setting the key**, one
  page per provider with its own screens (Anthropic, OpenAI, Google Gemini, OpenRouter;
  Anthropic through `ant auth login` with no key kept); Test and save; choosing a model and
  what it costs; where the key is kept; changing or removing it.
- **Plans**: reading a plan, Apply, Cancel, the results; conversations per site.
- **Your own agent through MCP**: turning it on, the key, one page per agent with the exact
  configuration and a first request (Claude Code, Claude Desktop, Codex, Gemini CLI,
  Antigravity, any MCP client over HTTP); the stdio bridge.
- **MCP tool reference** (generated, 28 tools: inputs, outputs, rules).
- Safety: only this computer, keys, history, what to review.

### 2.10 Developing (45)
- **Model**: concepts and the AEM / EDS term for each; the site folder file by file; the
  page file format (every block kind: `h1`–`h3`, `p`, `ul`, `hr`, component blocks, cells:
  text, paragraphs, links, images, lists, `cms-ref:` links); settings files.
- **Templates**: structure columns one by one; locked and editable; policies; elements;
  templates of content types; template inheritance of layout.
- **Layout and grid**: the 12 columns; spans, offsets, hidden per breakpoint; grid presets
  (Bootstrap, Tailwind) and a grid of your own; breakpoints; container widths; nested
  containers; the generated grid CSS.
- **Understanding a component**: how a block becomes HTML (parse, prepare, resolve,
  render); reading a component's folder; the library page as its spec.
- **Creating a component**, step by step: the folder in `conf/components/` (site) or in a
  theme or library; `component.json` (fields, kinds, variants, example, group, form);
  the Liquid markup (variables, parts, escaping, filters, what is refused); the CSS and the
  namespace rule; a browser script (`decorate`); texts and translations; the editor dialog
  it gets; testing it in the library; contributing it to the core (module, tests, locales).
- **Extending a component** (a section of its own, one how-to each, with a worked example
  on a real component): the layers (core, libraries and theme, site) and which one wins;
  overriding one file (only the CSS, only one Liquid part, only the script); keeping the
  core markup with `{{ core }}`; a new component that `extends` another and adds fields or
  variants; derived components in settings (a preset of an existing one); a new variant in
  a theme; a new field shown in the dialog; what survives an update of SeedPage; how to
  undo an extension.
- **Styling**: where a CSS rule goes, with when to use each: a theme stylesheet, a theme
  variant, a component's own CSS in `conf/components/`, an external stylesheet in
  `conf/resources`; tokens (colours, fonts, spacing); load order; scopes; contrast checks;
  "add a CSS rule" step by step for each place.
- **Themes**: `theme.json` reference (every key); extending a theme; fonts; palettes;
  the 14 themes that come with SeedPage.
- **Scripts**: component scripts, theme scripts, `conf/resources` and the CSP; what is
  allowed and why.
- **Build and output**: the pipeline; incremental builds; images; head, SEO, structured
  data; CSP; sitemap and robots.txt; `_headers`; search index; link rules.
- **Storage**: the store interface; folder, Git and Drive stores; Git sync, outbox,
  conflicts.
- **The service**: ports, addresses (`author.localhost`, previews), keys, APIs under
  `/seedpage/`.
- **CLI**: every command and option (generated from the usage texts).
- **Contributing**: tests and coverage gate, Spec Kit, commit rules, adding a locale
  (`/translate`), adding a starter, adding a theme, security reports.

### 2.11 Reference (generated, 9)
Site settings; page properties; fragment settings; template structure and layout columns;
field kinds; warnings (all 135: what, why, how to fix, where it shows); visitor texts;
interface texts by screen; keyboard shortcuts.

### 2.12 Help (8)
Troubleshooting by symptom (start, sign-in, publish, DNS, HTTPS, sync, Google); FAQ;
glossary; release notes; known limits; getting help (Discussions); reporting a
vulnerability.

## 3. Page kinds

- **Annotated screen**: one screenshot with numbered marks; a table (number, name, what it
  does, notes: hidden without advanced options, disabled when…); the processes that use it.
- **How-to**: before you start; numbered steps (component `steps`) with screenshots; how
  to check it worked; what can go wrong; related.
- **Concept**: what, why, how it fits, a diagram, related how-tos.
- **Format**: a full example, then each key, column or block explained in a table.
- **Reference** (generated): one entry per item, an anchor each.
- **Component**: the fourteen parts of §2.8.
- **Tutorial**: outcome, time, steps across screens, result, next steps.

## 4. What the product needs first

1. **Steps component** (`steps`): numbered steps with title, text and an optional image.
2. **Annotated screenshots by script**: Playwright opens SeedPage on the demo site in each
   language, goes to every screen and dialog of §2.3–§2.7, draws numbered marks from a
   list of selectors per screen, saves light images with descriptions; run again when the
   interface changes (one command, also in CI to warn when an image is stale).
3. **Docs generator** (`npm run docs -- --out <site folder>`): writes the generated pages
   (component catalog, Docs tables, references, CLI, MCP tools, warnings) into the site in
   the three languages, beside the hand-written pages; CI fails when they are out of date.
4. **Documentation texts per component** (`docs` beside `editor`: when to use, when not,
   accessibility, related) and per warning (why and how to fix), in the locale files.
5. **Search** in the `docs` template; a two-level side menu (sections and pages).
6. **Comparison table** (yes / no marks); syntax colouring at build time.
7. **Link and anchor checker** across the docs.
8. **A picture and real uses on each component page** (owner, 2026-12-02): today a
   component page links to the component library and shows the Doc table and the JSON,
   but no image. Add a screenshot of the example as the library renders it (taken by
   `docs:shots`, light, with its description), a "Where it is used" list linking to the
   starter demos whose pages use it (found by scanning the starters, so it stays true),
   and, for developers, the HTML it writes (rendered from the example at build time).

## 5. Phases

| Phase | Content | Pages |
|---|---|---|
| 1 | Product pieces of §4 | none |
| 2 | Component catalog and references (§2.8, §2.11) | 47 |
| 3 | Getting started, tutorial 1, the list of sites and the wizard (§2.1, §2.3) | 25 |
| 4 | The console and the page editor (§2.4, §2.5) | 70 |
| 5 | Publishing and Google (§2.6, §2.7) | 49 |
| 6 | AI and developing (§2.9, §2.10) | 59 |
| 7 | The other tutorials, help (§2.2, §2.12) | 15 |
| 8 | Review, Lighthouse, links, a run of every tutorial on macOS, Windows, Linux | all |
| later | pt-BR and es translations, a separate task | all |

Each phase ends published, the side menu grown to match.

## 6. Done means

- Every page of §2 in English; every screen and dialog annotated; every field of
  every form explained; every format with a full example.
- Generated pages produced by the generator and checked in CI; screenshots current.
- No build warning, no broken link or anchor, Lighthouse 100 everywhere.
- Every tutorial and how-to followed on a clean computer gives the stated result.

## 7. Open decisions

- The old "Get started" page: becomes tutorial 1, or leaves the header menu.
- Release notes: decided by the owner 2026-12-04: now, as 0.1.0, the first public version.

## 8. Progress

Each round of the work adds a line here (newest last).

- Phase 1: `steps` component done (feature 070).
- Phase 1: annotated screenshots by script done (feature 071, `npm run docs:shots`), console
  views listed; more screens are added as their pages are written.
- Phase 1: docs generator done (feature 072, `npm run docs -- --out <site>`): the English
  component catalog (overview and 37 pages) is live at seedpage.uk/en/docs/components/.
  Documentation texts per component (when to use it, when not, accessibility, related) in
  src/docs-texts/en.json, live. Warning texts (why, how to fix) come with the warnings
  reference.
- Phase 1: search and the section menu done (feature 073: written submenus, `open: current`);
  live in the English docs.
- Phase 1: comparison tables done (feature 074, `table (compare)`). Code colours at
  build time done (feature 075), live.
- Phase 1: link and anchor checker done (feature 076, `npm run check-links`); the site has
  none broken. Phase 1 is complete.
- Phase 2: the Reference section and its warnings page (all 136, by subject) are live. The
  warning texts already say what to do; longer "why" texts are added where a page needs
  them.
- Phase 2: site settings and page properties references live. Next: template columns
  (structure and layout), then field kinds.
- Phase 2: template columns reference live (template, structure and layout tabs, both
  grids' breakpoints; 76 pages, Lighthouse 100). Next: field kinds.
- Phase 2: field kinds reference live (component kinds, content model types and fields
  tab, field attributes for developers; 77 pages, Lighthouse 100). A table row starting
  with `source` turns a table into a data list; a test now guards generated tables.
  Next: visitor texts.
- Phase 2: visitor texts reference live (every site.* text by component; 78 pages,
  Lighthouse 100). Removed the unused site.byline text. Found: i18n.js siteMessages (a
  site's own visitor texts, a messages tab) is not wired into the build since the core
  redesign; the page says a site cannot change these texts. Next: interface texts.
- Phase 2: interface texts reference live: a first page and 15 screen pages with
  sections, every author.* and wizard.* text once (94 pages, Lighthouse 100, no build
  warning). Next: keyboard shortcuts.
- Phase 2: keyboard shortcuts reference live (95 pages, Lighthouse 100). Next: CLI
  commands, then MCP tools and the Docs table per component.
- Phase 2: commands reference live (every npm script by use, usage from the catalogs;
  96 pages, Lighthouse 100). Fixed stale usage texts (--draft, google connect) with a
  test. Next: MCP tools, then the Docs table per component.
- Phase 2: MCP tools reference live, generated from the tools themselves (how agents
  connect, 28 tools with their arguments, refusal codes; 97 pages, Lighthouse 100). Every
  tool argument now has a description (guarded by a test); h3 headings get anchors on
  pages with a table of contents. Next: the Docs table per component, then §4 item 8.
- Phase 2: component pages now show their classes (block, parts, variants, states),
  the visitor texts they use and their files (module, Liquid parts, browser scripts), read
  from the component's own files; wide Doc tables name their columns (td-has-header).
  Not yet published: the site folder has another session's unfinished 404 and home pages.
  Next: §4 item 8 (picture, real uses, HTML), then component warnings.
- §4 item 8, part 1: component pages link to the starter demos that use them (one place
  per starter, read from the starters' English pages, fragments and templates). Still
  not published (101 pages built clean, Lighthouse 100): waiting on the home page and
  404 changes in the site folder. Next: the picture and the HTML of the example.
- §4 item 8, part 2: component pages show the HTML their example writes, read from a
  built component library (`npm run docs -- --library-dir`). Still not published. Next:
  the picture of the example.
- §4 item 8, part 3: component pages show a picture of their example
  (`npm run docs:examples`, from the built library into the site's assets; 36 of 38,
  the navigation and the separator have nothing worth a picture). Still not published.
  Next: the warnings each component raises and its data source.
- Component pages, last part: "Warnings it can raise" (13 components, read from their
  modules) and "From a collection" (cards, table, products, dishes, schedule: the source,
  sort, limit, filter rows and those of the block). Still not published. Next: Phase 3,
  getting started.
- Phase 3, part 1: "Getting started" in the side menu, with "What SeedPage is"
  (`getting-started/index`) and "How it works" (one diagram, `assets/docs/how-it-works.svg`),
  written in the site folder (hand-written pages are kept there, not generated). 103 pages
  built clean, Lighthouse 100. Still not published. Next: installing on macOS, Windows and
  Linux.
- Phase 3, part 2 (§2.1 done): install on macOS, Windows and Linux (steps, the start files,
  what can go wrong), SeedPage home (each file and folder, SEEDPAGE_HOME, backups),
  updating and uninstalling. 108 pages built clean, Lighthouse 100. The Windows page is
  written from start.bat, not yet followed on a real Windows machine (Phase 8). Still not
  published. Next: §2.3, the list of sites and the setup wizard, which need the annotated
  screenshots of §4 item 2.
- §4 item 2 grown for §2.3: `docs:shots` also starts SeedPage itself on a home of its own
  with two starter sites (screens with `app: hub`): the list of sites, its account menu and
  "Add existing site"; marks of an open dialog are drawn inside it. Next: the list of sites
  page (annotated), then the wizard's screens.
- §2.3, part 1: "The list of sites" (`sites/index`, in the side menu after the tutorial):
  three annotated screenshots (the list, preferences, Add existing site) with a table per
  picture. 109 pages built clean, Lighthouse 100. Still not published. Next: the wizard,
  one page per step.
- §4 item 2 for the wizard: screens `wizard-gallery`, `wizard-customize` (its preview
  loaded) and `wizard-customize-github`; a screen may set its `height`, actions `gone`
  (wait until hidden) and `scroll`; a part outside the window gets no mark. Next: the
  wizard's pages (gallery, customize, then progress and done).
- §2.3, part 2: "Create a site: pick a starter" (`sites/create`) and "Create a site: make
  it yours" (`sites/customize`, with the GitHub options and their errors), annotated.
  111 pages built clean, Lighthouse 100. Still not published. Next: the wizard's progress
  and done steps (screens need a site really created, in the throwaway home).
- §2.3, part 3: "Create a site: progress and done" (`sites/ready`), with screens
  `wizard-progress` and `wizard-done` (a site really created in the throwaway home). The
  "Put it online" step is not on a folder site, so its screen waits for Phase 5
  (publishing). 112 pages built clean, Lighthouse 100. Still not published. Next: moving
  and removing a site, then the errors of the list and the wizard.
- §2.3, part 4: "Move or remove a site" (`sites/move-remove`), with screens `sites-move`,
  `sites-remove` and `sites-deleted`: moving to GitHub or Drive, removing, deleting,
  restoring and deleting for good. 113 pages built clean, Lighthouse 100. Still not
  published. Next: the errors of the list and the wizard.
- §2.3, part 5: "Errors" (`reference/errors`), generated by `npm run docs` from every
  `wizard.error.*` and `author.error.*` text, by subject, with what to do where the message
  does not say it; linked from the list of sites. 114 pages built clean, Lighthouse 100.
  Still not published. Next: Phase 4, the console.
- §2.4, part 1: "Tour of the console" (`console/index`), with screens `console-pages` and
  `user-menu`; in the side menu after the list of sites. 115 pages built clean,
  Lighthouse 100. Still not published. Next: the Pages section.
- §2.4, part 2: "Pages" (`console/pages`), with screens `console-page-selected`,
  `console-new-page` and `console-properties`: the tree, the selection bar, creating a
  page, its properties, missing pages and translations. 116 pages built clean,
  Lighthouse 100. Still not published. Next: the Templates section.
- §2.4, part 3: "Templates" (`console/templates`), with screens `console-templates`,
  `console-template-selected` and `console-new-template`: what a template is, blank or a
  copy, what stops a delete. 117 pages built clean, Lighthouse 100. Still not published.
  Next: the Fragments section.
- §2.4, part 4: "Fragments" (`console/fragments`), with screens `console-fragments` and
  `console-fragment-selected`: folders by language, new fragment, details, languages,
  delete. The console does not show where a fragment is used yet. 118 pages built clean,
  Lighthouse 100. Still not published. Next: the Tags section.
- §2.4, part 5: "Tags" (`console/tags`), with screens `console-tags`, `console-new-tag`
  and `console-tag-selected` (the shot makes a tag first: no starter has tags). Tags have
  no Move; the plan's "move" is left out. 119 pages built clean, Lighthouse 100. Still
  not published. Next: the Assets section.
- §2.4, part 6: "Assets" (`console/assets`), with screen `console-assets`: folders,
  upload (10 MB, names), delete, and what the build makes of an image (WebP 400/800/1600,
  never upscaled, hashed names, lazy but the first, the 1200x630 share image). Alt text
  lives on the component, not the asset. 120 pages built clean, Lighthouse 100. Still not
  published. Next: the Content section.
- §2.4, part 7: "Content" (`console/content`), items: screens `console-content` and
  `console-content-item`, on the Rio Vivo starter (a screen may now name its `starter`;
  only ngo has a content type). The empty Content note said the advanced options were in
  Settings; it now says the user menu, in every language. 121 pages built clean,
  Lighthouse 100. Still not published. Next: content types (the type editor).
- §2.4, part 8: "Content types" (`console/content-types`), screens `console-type` and
  `console-type-roles` on Rio Vivo: fields and their types, required and translated, the
  template, roles, channels and what a change does to existing items. 122 pages built
  clean, Lighthouse 100. Still not published. Next: the Data section.
- §2.4, part 9: "Data" (`console/data`), collections on the Bistro Verde starter: screens
  `console-collection`, `console-collection-row` (a wide table scrolls sideways; the image
  column and row buttons are at its end) and `console-new-collection`; the components that
  read a collection and their filter, sort, limit, columns and labels; making it a content
  type. 123 pages built clean, Lighthouse 100. Still not published. Next: Settings, one
  page per group.
- §2.4, part 10: "Settings" (`console/settings`), screen `console-settings-general`: the
  General group, the address and robots.txt, Publishing, a line per other group. The
  Publishing group said "could not be read" where the service does not publish (the demo);
  it is now hidden there, as the Publish button is, and that text is gone. 124 pages built
  clean, Lighthouse 100. Still not published. Next: the Languages settings.
- §2.4, part 11: "Languages settings" (`console/settings-languages`), screen
  `console-settings-languages` on Bistro Verde. Found: adding the first other language to a
  one-language site with pages only wrote the setting, and every page (at the root, not in
  a language folder) stopped being published; taking the last one away published every
  language's pages as the main one's. Settings now refuses both (`first_language`,
  `last_language`) and says why. Moving a site's content into language folders, with its
  links on folder and Git sites (ids are paths), is a feature for the owner to decide.
  125 pages built clean, Lighthouse 100. Still not published. Next: the Search engines
  settings.
- §2.4, part 12: "Search engines settings" (`console/settings-search-engines`), screen
  `console-settings-search`: the generator tag, nofollow (external or domains) and
  sponsored, how domains match (subdomains, www, both rels, never internal). 126 pages
  built clean, Lighthouse 100. Published 2026-12-03 with rounds 19 to 44.
- §2.4, part 13: "Look and advanced settings" (`console/settings-look`), screen
  `console-settings-look`: theme, logo, share image order, container markers. The
  Publishing group hidden in part 10 still showed: `.settings__group` sets `display: grid`,
  which beat `hidden`; it now has its own `[hidden]` rule, and `console-settings-general`
  was taken again. 127 pages built clean, Lighthouse 100. Published.
- §2.4, part 14: "Sync with GitHub" (`console/sync`). The AI item of §2.4 is §2.9. A
  screen may now give the service's `answers` itself (Playwright routes), so the sync
  panel and a conflict are shot on the folder demo: `console-sync`, `console-sync-conflict`.
  Gaps seen: a conflict names the file (content/pages/en/index.json), not the page, and
  cells by row and column, not by field. 128 pages built clean, Lighthouse 100. Published.
  Publishing it found two service faults, both fixed: a route that threw stopped the whole
  service (an async request handler with no catch); and a GitHub branch ref naming a commit
  never fetched (an interrupted fetch) made every sync state throw. To check: the first
  publish right after starting failed with only "could not publish", nothing in the log;
  the second worked. Next: §2.5, the page editor tour.
- To check: the publish panel shows the DNS "last step" even when the domain already works.
- 2026-12-03, §2.5 part 1: the tour of the editor (docs/editor/), with three annotated
  screens (editor, page menu, modes) and an entry in the docs menu. Found: the editor
  opened right after start shows the page without its theme, since the canvas takes the
  theme's files from the first preview, still building; a reload fixes it. The screenshots
  now wait for that preview. To check: the canvas could reload itself when the first
  preview ends. Next: the components panel.
- 2026-12-03, §2.5 part 2: the components panel (docs/editor/components-panel), with the
  panel filtered and a container's drop zone (a screen's selector can reach into the
  canvas with `#frame >> internal:control=enter-frame >> ...`). The blue line of a drag in
  progress is described, not shown: a native drag into the canvas does not happen under
  Playwright. Next: the component toolbar.
- 2026-12-03, §2.5 part 3: the component toolbar (docs/editor/toolbar), with a selected
  component and a locked one. Gap: the plan names Duplicate and Select parent, which the
  toolbar does not have (it has Edit, Move up, Move down, Delete, Edit fragment or
  template, and Edit in Google Docs on Drive); the page describes what is there. Next: the
  component dialog.
- 2026-12-03, §2.5 part 4: the component dialog (docs/editor/dialog), its tabs, items and
  buttons. Found: 70 of the 95 style names the themes add have no label, so the Styles tab
  showed them raw (cover, band-dark); a style without a label now shows its name made
  readable (Cover, Band dark). For the owner: a theme cannot give its styles translated
  labels; a place for them in the theme (theme.json or the theme's own locales) is still
  to decide. Next: the dialog's field kinds, text first.
- 2026-12-03, §2.5 part 5: text and rich text fields (docs/editor/text-fields). Gap: a
  rich text mark covers a whole line, so a link or bold word inside a sentence cannot be
  written in the dialog (only in the Doc on Drive sites); the page says so. Next: links.
- 2026-12-03, §2.5 part 6: link fields (docs/editor/link-fields). Found: a page address
  typed by hand in a link field was kept as text, so the link broke when the page moved
  (rich text and Choose page kept the page); it now keeps the page too. The screenshots
  draw a window's marks in the topmost open dialog (the page chooser over the dialog).
  Next: image fields.
- 2026-12-03, §2.5 part 7: image fields (docs/editor/image-fields), with the field, the
  image chooser and the editor's Assets tab. Gap: images are uploaded only in the console's
  Assets section, not from the editor's image field or Assets tab. Next: choices, lists and
  code.
- 2026-12-03, §2.5 part 5 again: the whole-line gap closed by feature 081 (a rich text
  editor in the dialog: bold, italic and links on any words, headings, lists). The text
  fields page now shows its bar and its link form; the dialog's screenshot retaken. Next:
  choices, lists and code.
- 2026-12-03, §2.5 part 8: choices, lists and code (docs/editor/choice-fields). Found: the
  Navigation and Previous and next settings (depth, order, open submenus) were boxes to type
  in, so a typo only showed as a build warning; they are now menus with labelled values. Two
  hints of one field ran together on a line; each now has its own. Gap: no starter page has a
  Code or Share component, so the code field is described without a screenshot. Next: fields
  filled from a linked page (teaser).
- 2026-12-03, §2.5 part 9: fields from a linked page (docs/editor/linked-fields), the
  teaser's From the linked page and Written here. Found while publishing: right after
  SeedPage starts, the commits of changes made outside the console and the publish's commit
  reach GitHub seconds apart, GitHub Pages fails the builds pushed close together, and the
  publish gave up on the first failed build; it now asks Pages to build again (twice at
  most). A publish failure with no known cause is now written to SeedPage's log. Next: the
  Styles tab, required fields and errors.
- 2026-12-03, §2.5 part 10: required fields (docs/editor/required-fields). Found: the
  component dialog ignored the fields a component marks required, so Done saved a Title with
  no title or an accordion item with no answer; required fields now say Required, and Done
  waits until they are filled (a field the linked page fills is not missing). The Styles tab
  is already on the dialog page. Next: the text between components.
- 2026-12-03, §2.5 part 11: text between components (docs/editor/text), selected and
  edited in the rich text box (Heading 1 offered there). Gap: in the editor a run of text
  is only changed, never moved, removed or added between components; on folder and Git
  sites there is no other place to do it. Found while publishing: the generic failure left
  after the Pages fix was GitHub refusing the site's git push (GitPushError) when another
  push had moved the branch a moment before; a refused push now brings GitHub's commits in
  and is sent again, as one found behind already was. Next: containers.
- 2026-12-03, §2.5 part 12: docs/editor/containers (the template's open containers in the
  Content tree, a container of the page's own in nested mode, its styles, policies, the Doc's
  markers), with three screens of the business FAQ page. Two product fixes on the way: the
  page Container now sits under Layout with a purpose (it was under This site, blank), and
  removing a page container takes its closing marker too, keeping what it held (it left the
  marker behind, with a warning on the page). Next: Layout mode.
- 2026-12-03, §2.5 part 13: docs/editor/layout (devices, columns and offsets by dragging,
  widths that carry from the phone up, Hide here, container and fragment widths, what a style
  does instead), three screens. The plan's "reset" has no control in the product: a width is
  undone by dragging it back, which the page says. Next: Preview.
- 2026-12-03, §2.5 part 14: docs/editor/preview (Preview mode, links in it, the site's
  preview address, the building screen, who can see it), two screens. Product piece first:
  nothing in the interface opened a page on its preview address (only the wizard's last
  step did), so the page menu has See the preview in a new tab, through /seedpage/preview on
  the author address, which hands over the key. Next: page properties, warnings, history.
- 2026-12-03, §2.5 part 15: docs/editor/page (page properties from the editor, warnings,
  history), four screens. Product pieces first: the editor said "see the build report", which
  no screen shows, so the page menu now has Warnings (n) with each warning in words (the
  interface gets the editor.warning texts; the message has plural forms); an image linked from
  a component with no description now warns in the editor on folder and Git sites (only Doc
  images did); an alt that merely ends in .jpg is no longer taken for a file name. Gap for the
  owner: the editor has no Undo nor a history view; the page points to Drive's version history
  and the site's Git history.

  Part 16 (2026-12-03): `docs/editor/fragment` ("The fragment editor") with two screenshots
  (the fragment in its editor, its menu). Writing it showed the fragment drawn unstyled in its
  editor; the editor now frames it as the templates place it (a header as the site's header),
  so the theme styles it as on the pages.

  Part 17 (2026-12-03): `docs/editor/template` ("The template editor") with three
  screenshots (the template as a page, a container's toolbar, its properties). Gap seen:
  the lists of allowed components (conf/policies) have no screen in the console; they are
  edited in the settings files or by an AI agent.

  Part 18 (2026-12-03): `docs/editor/translate` ("Translate a page") with two screenshots
  (a page's Languages, a page not translated yet). It documents what exists: the copy made
  from the console, translated in the editor or by an AI agent. Gaps against the plan: no
  side-by-side view, no marking a translation done, and a copy's links to pages still lead
  to the source language's pages (only fragments are relinked).

  Part 19 (2026-12-03), Phase 5 begins: `docs/publishing` ("Publishing", in the side menu
  after the page editor) with the Publish panel the first time; a second screenshot, the
  panel switching hosts from Settings, is taken for the page on changing destination. The
  panel's answers are given by the screens themselves, as the demo does not publish.

  Part 20 (2026-12-03): `docs/publishing/github-pages` with three screenshots (the code,
  the steps of a first publish, the end). A screen may now give a streamed answer
  (`streams` in `scripts/docs-screens.json`: the events of a POST, one JSON per line), so
  the publish steps are drawn without publishing.

  Part 21 (2026-12-03): `docs/publishing/cloudflare-pages` with two screenshots (the token,
  with the account choice; the steps). Gap found: publishing on Cloudflare Pages always
  writes the pages.dev address in the settings, replacing a domain of your own there, and
  no domain is attached to the project (`cloudflare-online.js`); only GitHub Pages keeps one.
  The pages say so. For the owner: attach own domains on Cloudflare, or keep the setting.

  Part 22 (2026-12-03): `docs/publishing/change-destination` with the panel switching hosts
  and the end of a move (the old copy still online).

  Part 23 (2026-12-03): `docs/publishing/own-domain` with the address setting and the end of
  a publish showing the DNS records (apex and subdomain, Cloudflare and other providers,
  HTTPS). Next: publishing from CI.
  Part 24 (2026-12-03): `docs/publishing/ci` with GitHub Actions workflows that write the
  pages where Publish does (docs/ of the pages repository): a GitHub site with everything
  public, one with private sources (a fine-grained token), and a Drive site (a read-only
  service account through Workload Identity Federation, on a schedule). Building a folder or
  Git site from the command line needed `build-site --folder`, added. Next: what is published.
  Part 25 (2026-12-03): `docs/publishing/what-is-published`: pages, images, styles and
  scripts, sitemap, robots.txt, llms.txt, structured data, search index, CSP and `_headers`,
  and checking a site with Lighthouse. Section 2.6 is done. Next: 2.7 Google Drive, setup.
  Part 26 (2026-12-03): `docs/google/index` (the section, in the side menu) and
  `docs/google/setup`: why a project of your own, the project and the three APIs, the consent
  screen (Internal, External published, Testing), the Desktop app client, `npm run google`
  `client`, `login` and `status`, a team, signing out, CI. Written as steps without
  screenshots: Google Cloud's screens need a real Google account to capture (owner). Gaps:
  no way to sign out of Google in SeedPage (only deleting `google-user.json`); the side menu
  of the docs reached the nav's 50-link warning on component pages, so its "Documentation"
  entry (also in the header and breadcrumb) was dropped; the next section will reach it
  again unless the catalog stops opening there. Next: the site folder in Drive.
  Part 27 (2026-12-03): `docs/google/site-folder`: the tree, each file and folder of conf and
  content, names (addresses, _ and ~ left out, eight levels), languages, Drive sharing per
  role (Viewer on the site, Editor on content for editors), `npm run google -- create`.
  Gap: the plan said editors of content publish, but publishing is decided by access to the
  host, not by Drive (`rightsFolderId` is mapped and unused). Next: writing a page in Docs.
  Part 28 (2026-12-03): `docs/google/write-page`: the Doc's name and Heading 1, text,
  components as tables, variants, keyed rows and rows in order, images and alt text, links
  to Docs, lists in cells, empty cells, the fragment table, container markers, named
  ranges, the warnings. Next: containers in a Doc.
  Part 29 (2026-12-03): `docs/google/containers`: marker tables, two containers, simple and
  nested (`container_mode`), a page's own group, each container warning and what to do.
  Gap: the checker's fixes (`doc-check.js` offers them, `author-write.js fix` applies them)
  have had no screen since the Chrome extension was removed: `checkPage` and `fix` are not
  routed, so the page tells people to fix the Doc by hand from the Warnings list. Next: component
  identity.
  Part 30 (2026-12-03): `docs/google/identity`: the `cms:<id>` named range, when the editor
  gives it, what it keeps (layout rows, edits by id), copying and retyping a table in Docs.
  Next: editing in Docs and in SeedPage on the same site.
  Part 31 (2026-12-03): `docs/google/docs-and-seedpage`: what each writes, the preview
  following Drive's changes, reloading the editor, two people on the same component (Done
  rewrites the table), version history, when to use which. The per-component Docs tables of
  the plan are already in each catalog page ("In Google Docs"). Gap: the open editor does
  not notice a change made in Docs; it needs a reload. Next: every Sheet and every tab.
  Part 32 (2026-12-03): `docs/google/sheets`, first half of "every Sheet": the list of Sheets
  and tabs, the header row rule, conf/site (site tab pointing to the reference; theme tab
  with the tokens), conf/policies, conf/resources (where patterns, CSP). Gaps: no console
  screen edits the theme tab (only the wizard writes it); the messages tab of
  `i18n.js siteMessages` is read by nothing. Next: the content Sheets (page and fragment
  settings, tags, models, data).
  Part 33 (2026-12-03): `docs/google/sheets-content`: page settings (properties, layout and
  its columns), fragment settings, content/tags, conf/models (model, fields, channels) and
  data collections (Sheet or JSON), with examples. "Every Sheet and every tab" is done.
  Next: fragments and assets in Drive.
  Part 34 (2026-12-04): `docs/google/fragments-and-files`: fragments as Docs (paths,
  languages, placed by templates or a fragment table), content/assets (images resized,
  other files as they are, only what is used, favicon PNG or ICO, fields keep the file),
  images pasted in a Doc, sharing. Next: moving a site from Drive and back.
  Part 35 (2026-12-04): `docs/google/troubleshooting`: sign-in, Google's limits, files
  SeedPage cannot read, sharing, each with SeedPage's own message. Skipped, needs the owner:
  "Moving a site from Drive to a folder or GitHub, and back" has no product behind it; Move
  exists only for a site on this computer (to GitHub or Drive), and nothing converts a Drive
  or GitHub site back. Section 2.7 is otherwise done. Next: 2.9 AI.
  Part 36 (2026-12-04): `docs/ai/chat`, the chat in the console, with two new screens
  (`ai-setup`, `ai-chat` in `scripts/docs-screens.json`, answered so no key is needed):
  providers, the key and its test, model and cost, plans with Apply and Cancel, where keys
  and conversations are kept. `docs/ai` stays the section's overview and links it. Next:
  the plans page of 2.9.
  Part 37 (2026-12-04): `docs/ai/plans`: reading a plan, Deletes, Apply and each step's
  result (a failed step does not stop the others), the report, undoing, conversations per
  site. New screen `ai-plan-applied`. Next: the per-provider key pages of 2.9.
  Part 38 (2026-12-04): the key pages `docs/ai/anthropic`, `anthropic-signin`, `openai`,
  `gemini`, `openrouter`, each with SeedPage's setup screen for that provider (new screens
  `ai-key-*`), models, and what each error means. The providers' own sites have no
  screenshots: that needs real accounts (owner). Found: only Anthropic reports a
  conversation's cost in the console (the other providers' `cost` is 0, so the figure is
  hidden); the chat page now says so. Next: MCP per agent, 2.9.
  Part 39 (2026-12-04): `docs/ai/agents/index` (turning agents on, the key, by command
  through the bridge or by address, what an agent can do, safety) and one page per agent:
  `claude-code`, `claude-desktop`, `codex`, `gemini-cli`, `antigravity`, `other`, with the
  exact configuration from `agentSetups`. New screens `ai-agents-off`, `ai-agents-on`.
  The MCP tool reference exists (`reference/mcp-tools`); safety is on the agents page.
  Next: the 2.9 overview of what the AI can do, by task.
  Part 40 (2026-12-04): `docs/ai` rewritten as the section's overview: what the AI does by
  task, with requests to copy, what it does not do, and every page of the section. Section
  2.9 is done. Gaps for the owner, the plan lists them as AI tasks but no tool exists: fill a
  Data collection, create or change content types, write image descriptions (an image value
  from an agent is `{ asset }` only). Next: 2.10 Developing.
  Part 41 (2026-12-04): 2.10 begins. `docs/developers/model` (every concept with its AEM
  and EDS term, content and configuration, where a site lives) and
  `docs/developers/site-files` (the folder file by file, settings files as tabs, the page
  file's entries and cells, collections), linked from `docs/developers`. Next: templates.
  Part 42 (2026-12-04): `docs/developers/templates` ("Writing templates": an article
  template file, locked and editable, fragments, policies, HTML elements, templates of
  content types with the `fields` column, what a change does) and `docs/developers/layout`
  (the layout tab's columns, who sets what, widths, nested containers, Bootstrap and
  Tailwind classes, breakpoints; no grid of one's own). Next: understanding a component.
  Part 43 (2026-12-04): `docs/developers/understanding-components`: parse, prepare,
  resolve, render; the folder of a component with its AEM and EDS equivalents; quote read
  field by field with its real Liquid; the library page as the spec. Next: creating a
  component, step by step.
  Part 44 (2026-12-04): `docs/developers/creating-components`, built on Senda's real
  `departures` (component.json, Liquid, CSS), with what Liquid gets and refuses, scripts
  (`export default decorate`), theme texts, the library check, and the core route. Differs
  from the plan: a site's `conf/components/` is no longer read (core-model §10, "components
  live in git"), so a component is made in a theme; a theme component.json takes `fields`,
  `items`, `variants`, `description` only (no example, group or form: those are core
  `editor` keys). Next: extending a component.
  Part 45 (2026-12-04): `docs/developers/extending-components`: layers, the lightest change
  first (variant, theme CSS, one Liquid part, `{{ core }}`, `extends`, a script), with
  Senda's `trip-teaser` and `article-teaser`; updates and undoing. Differs from the plan:
  derived components in site settings are gone (the `components` tab, core-model §10), and
  `extends` cannot add fields (component.json with `extends` takes only variants and
  defaults), so "a new field in the dialog" means a new component. The generated component
  pages still say "a theme or a site" changes a part: only a theme can now (docs generator,
  `build-docs.js`). Next: styling.
  Part 46 (2026-12-04): `docs/developers/styling`: where a rule goes (tokens, the site's
  `theme` tab, theme stylesheets with `templates`/`blocks`/`media`, a component's CSS,
  variants, `conf/resources`), palettes, load order and the cascade layers, contrast
  checks, "add a CSS rule" for each place. Differs from the plan: a component's CSS is in
  the theme's `components/<name>/`, not `conf/components/`. For the owner: theme
  stylesheets load outside the cascade layers, so a colour written in one beats the site's
  `theme` tab (the page says to keep colours in tokens); `"optional": true` styles can be
  declared but nothing turns them on (`site-theme.js` passes an empty list), and the
  consent scope of themes.md §4 is not built, so the page leaves both out; a theme's
  `contrast` pairs are checked only by SeedPage's tests on its own themes, not at build.
  Next: themes.
  Part 47 (2026-12-04): `docs/developers/themes`: the theme folder, every `theme.json` key,
  what each key does along `extends`, where one's own theme lives (the sites file's
  `themes`, a folder or a pinned Git repository), fonts as files with `@font-face`, theme
  texts, the library, and the 14 themes with their starters. For the owner: a site made
  with `npm start` can name theme sources only by editing SeedPage home's `sites.json` by
  hand; no screen offers it. Next: scripts.
  Part 48 (2026-12-04): `docs/developers/scripts`: component scripts (`decorate(block)`),
  theme scripts (`load`, `position`, scopes), external scripts in `conf/resources`, the
  policy directive by directive, the other headers, what a script may not do, why, and how
  to check one. For the owner: `connect-src` stays `'self'` even for hosts in
  `conf/resources`, so an analytics or booking widget that calls its own server is refused
  (the page says so); a component script is published alone, so its imports of other theme
  files break; `docs/design/security.md` "Code from conf/" still describes code in `conf/`,
  which the build no longer reads. Next: build and output.
  Part 49 (2026-12-04): `docs/developers/build`: the pipeline in five steps, incremental
  builds (`build-state.json`, what a change rebuilds, summaries), images (WebP at
  400/800/1600, hashes, share image), head tags, SEO warnings, structured data, site
  files, `_headers` and where it is read, link rules, the output folder. For the owner:
  `security.md` lists link schemes (`javascript:`, `data:`) as "to add"; only a theme
  component's rendered markup is checked (`component-templates.js`, `unsafe_component_template`),
  not core components' links. Next: storage.
  Part 50 (2026-12-04): `docs/developers/storage`: the store's operations as built
  (`drive-store.js`; `changes(since)` and `linkOf` of storage.md §3 were not built), the
  folder, Git and GitHub (commits, 5 s push, 5 min pull, two repositories), the outbox,
  merging by component and conflicts, Drive (stamps, kept Docs, 30-minute image addresses,
  slowing down), moving a site. Next: the service.
  Part 51 (2026-12-04): `docs/developers/service`: the port (8787 or a free one, kept in
  `workspace/service.json`), the three localhost addresses and why the preview and editor
  are apart, keys and `/seedpage/enter`, the paths under `/seedpage/` by address, the MCP
  server's guards, previews that follow changes (Drive every 3 s, GitHub every 5 min),
  stopping. The page says the editor's API may change and points programs to MCP. Next:
  CLI.
  Part 52 (2026-12-04): CLI. `docs/reference/commands` is the generated CLI page; it was
  regenerated (`npm run docs` with `--library https://demo.seedpage.uk/library/components/`
  and `--library-dir`; the address needs that trailing path) and now has `vendor:tiptap`,
  `build --folder` and `library --sitemap`; the same run refreshed errors, MCP tools and
  interface texts. The developers page links to it. Next: contributing.
  Part 53 (2026-12-04): `docs/developers/contributing`: getting the code, the rules in
  short, before a pull request, CI, commits, Spec Kit, translating (`/translate`), adding a
  starter, a theme or a component, security reports. This ends 2.10. For the owner: the
  constitution says Node.js 20 or later, `package.json` and CI say 22 (the page says 22).
  Next: 2.11 Reference, checking what is generated against the plan.
  Part 54 (2026-12-04): 2.11 Reference checked against the plan. Every item is generated
  (site settings, page properties with fragment settings, template columns, field kinds,
  warnings, errors, visitor and interface texts, shortcuts, commands, MCP tools). The
  warnings were missing "how to fix": a third column now comes from
  `src/docs-warning-fixes.js` (English, one line per code, a test fails when a code has
  none), on the warnings page and in each component page's warnings. "Where it shows" stays
  the page's opening paragraph (the editor and the build report). Next: 2.12 Help.
  Part 55 (2026-12-04): 2.12 Help started: `docs/help/index` (linked as a card from the
  documentation home) and `docs/help/troubleshooting`, by symptom: start, opening a page
  (the key), the preview, sign-in, publishing, domain and HTTPS, sync, Google, still stuck.
  Next: FAQ.
  Part 56 (2026-12-04): `docs/help/faq` ("Questions and answers"): the basics, your
  content, publishing, working together, features. The scripts page now lists every embed
  host (Spotify, SoundCloud, Google Docs were missing). For the owner: no analytics is
  possible (a host's injected beacon is blocked too, by `script-src`/`connect-src`); no
  form component yet (forms.md is a proposal); no approval step before publishing. Next:
  glossary.
  Part 57 (2026-12-04): `docs/help/glossary`: 37 terms, alphabetical, each with the page
  that explains it, linked from the help index. Next: known limits.
  Part 58 (2026-12-04): `docs/help/known-limits`: what SeedPage does not do yet, grouped
  (published site, editing, AI, publishing, where a site lives), each with what to do
  instead, from the gaps noted in earlier parts; linked from the help index. Next: getting
  help and reporting a vulnerability, then release notes (needs the owner: no public
  release yet).
- 2026-12-04: the rich text screenshots (editor-field-richtext, editor-richtext-link,
  editor-text-dialog) retaken: the toolbar's Paragraph menu had stretched across the field.
  A content item's rich text fields now use the same editor; the Content section's page
  should show it when it is written.
  Part 59 (2026-12-04): `docs/help/getting-help` (Discussions, Issues, what a bug report
  includes and leaves out) and `docs/help/security` (private advisory, from SECURITY.md),
  both linked from the help index. Next: release notes, which needs the owner (§7).
  Part 60 (2026-12-04): `docs/help/release-notes`, the owner's choice (§7): 0.1.0, the
  first public version, what it brings with a link per area, linked from the help index.
  Every page of §2.12 is written.
