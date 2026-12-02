# Feature Specification: Content types

**Feature**: 037-content-types · **Created**: 2026-11-23 · **Status**: Built (see As built)

**Input** (owner, 2026-11-23): a way to define a type of content by its attributes and
the type of each attribute, associate a template with a fixed layout to that type, and
create pages of that type by filling only those attributes; news, events and the like
always have the same shape. Like OpenText WEM's content type definitions (CTD) with a
presentation and channels, and AEM's content fragment models. Decided in the
conversation: data and page are separate, as in WEM; the page is generated, never made by
hand per item (the weak point of AEM, where each fragment needs a page and a component
pointing at it); a channel hangs the detail pages under a parent page of the site; an
item has at most one address per site, and across sites one address is canonical.

## Why

Today a page is free composition: an editor builds each event out of a hero, texts and
facts, every one a little different, and a date is only text, so the site cannot list
"upcoming events in order". Fields with types exist only in components, which a developer
writes. A CMS for the market needs the site admin to model content (events, news, jobs,
products, recipes) without code, and the editor to fill a form and get a finished page.

## Terms

| Term | Job | WEM | AEM |
|---|---|---|---|
| Model | the fields and their types, the template and the channels of a kind of content | content type definition | content fragment model |
| Item | one piece of content of a model, its field values | content instance | content fragment |
| Detail template | the fixed layout of every page of a model | presentation | page template + fragment component |
| Channel | where a model's items become pages: a site and a parent page | channel | (none) |

## User Scenarios & Testing

### User Story 1 - The admin models a kind of content (P1)

A site admin creates the model **Event** with the fields title (text), cover (image),
start (date and time), venue (text), price (number), description (rich text), chooses the
template `event-detail`, and adds a channel: this site, under the page **Events**. In the
template they say once which field each locked component shows: the hero takes cover and
title, the facts take start and venue, the text takes description.

**Why this priority**: nothing else exists without a model.

**Independent Test**: define the model and template on the fake Drive, add one item by
hand, build, and find the detail page with every field in place.

**Acceptance**:
1. Given the model, its template and channel, when the site is built, then each Event
   item has a page at `/events/<item-slug>/` laid out by `event-detail`, its locked
   components showing the item's fields.
2. Given a field shown by the template but empty in an item, then that part of the
   component is left out, as an empty component field is today.
3. Given a model whose template does not exist, then no detail page is made and the build
   warns naming the model.

### User Story 2 - The editor creates an item and gets a page (P1)

An editor opens the console, goes to the content of type Event, chooses **New**, picks a
folder and fills a form made from the model's fields: a text box, an image picker, a date
and time, a number, a rich text editor. They save. They never choose a template, place a
component or create a page.

**Why this priority**: the reason for the feature; the editor's whole job is the form.

**Independent Test**: in the author interface on the demo site, create an Event, save,
open the preview, and see the finished detail page.

**Acceptance**:
1. Given the model Event, when the editor chooses New, then the form shows one input per
   field, in the model's order, with its label in the console's language and its kind
   from the field's type.
2. Given a required field left empty, then the form does not save and says which field.
3. Given a saved item, when the preview opens, then it shows the detail page as the build
   will make it.
4. Given an item opened again, then the form shows its saved values, and saving keeps the
   item's identity and address.
5. Given a model with a new field added later, then existing items open with that field
   empty, and nothing else changes.

### User Story 3 - Lists by typed fields (P1)

The Events page shows the upcoming events, nearest first, as cards. The home page shows
the three latest news items. The editor places a list component and chooses the model, a
field to sort by, and optionally a filter on a field.

Items are grouped three ways, as in AEM and WEM: by **folder** (fixed groups the editor
keeps, one folder per item), by **field or tag** (groups that overlap and may span
models), and **by hand** (a curated selection in a chosen order).

**Why this priority**: typed fields are worth little if the site cannot order and select
by them; it is what a page of free components cannot do.

**Independent Test**: three events with different start dates, one in the past; the list
of upcoming events by start shows the two future ones, nearest first.

**Acceptance**:
1. Given a list of model Event sorted by start ascending with "from today", then it shows
   only items whose start is on or after the day of the build, nearest first, each linking
   to its detail page on this site.
2. Given a list of model News sorted by date descending with limit 3, then it shows the
   three latest.
3. Given a filter on an option field (category = jazz), then only matching items show.
4. Given items organised in subfolders of the model's folder (`festival-2027/`,
   `theatre/`), when the list names the folder `festival-2027`, then only the items in it
   (and its subfolders) show; their addresses do not include the folder.
5. Given a tag `festival-2027` on events and on news items, when a list without a model
   names that tag, then items of both models show together.
6. Given a list where the editor picked four items by hand, then exactly those show, in
   the order picked, whatever their folders or fields.
7. Given a model whose items have no channel on this site, then the list shows nothing and
   the editor is told why.

### User Story 4 - Where detail pages may live (P2)

The admin decides under which pages items may appear: the template of the **Events** page
accepts the model Event as children; the **About** page accepts none. Each model has at
most one channel per site, so an item never has two addresses in one site.

**Why this priority**: keeps the page tree coherent and avoids duplicate addresses; the
basic case (one site, one channel) works without it.

**Independent Test**: a channel pointing at a parent page whose template does not allow
the model is refused, and the build warns.

**Acceptance**:
1. Given a parent page whose template lists the model in its allowed models, then the
   channel is valid and the detail pages are children of that page: their address,
   breadcrumb and place in navigation come from it.
2. Given a parent page whose template does not allow the model, then no detail pages are
   made on that channel and the build warns.
3. Given two channels of the same model for the same site, then only the first is used
   and the build warns.
4. Given the parent page renamed or moved, then the detail pages follow it at the next
   build.
5. Given an item whose slug is the same as a real child page of the parent, then the real
   page keeps the address and the build warns naming the item.

### User Story 5 - One item on several sites, one canonical address (P3)

A news item written once appears on the group's main site and on a regional site. One of
the two addresses is the canonical one; the other page says so, and search engines rank
only the canonical one.

**Why this priority**: valuable for groups of sites, not needed by a single site.

**Independent Test**: build two sites sharing a model; the non-canonical page carries a
canonical link to the other site's address and is not in its sitemap.

**Acceptance**:
1. Given a model with channels on two sites, one marked canonical, then the other site's
   detail page has its canonical link pointing at the canonical site's address and is
   left out of that site's sitemap.
2. Given an item that names another channel as its canonical, then that channel's address
   is the canonical one for that item only.
3. Given channels on several sites with none marked canonical, then the first channel is
   canonical and the build warns.
4. Given an item translated into another language, then its pages in each language link
   to each other as language alternates and none is a duplicate of another.

### Edge Cases

- An invalid value (text in a date field, a word in a number field, an option not in the
  list): the field is treated as empty and the build warns naming the item and field.
- A required field empty in an item edited outside the console: the item gets no detail
  page and is left out of lists and data, with a warning.
- An item whose model was deleted: it is ignored, with a warning; nothing is deleted.
- A field removed from a model: the value stays in the item but is not shown, as content
  of a missing container stays in a page today.
- A field renamed in the model: treated as removed plus added; the old values are not
  moved (the admin is warned in the console before saving the rename).
- Two items of a model with the same slug under the same parent: the one first in path
  order keeps the address, the other gets no page, with a warning.
- An item in a folder an editor cannot write: it is shown read-only in the console, as
  pages are.
- The item's table copied into a page Doc among components: it is not an item there; the
  build warns that a model table is not a component.
- A folder cannot hold items of different models; grouping across models is done with
  tags.
- An item picked by hand that has no page on this site (no channel here, incomplete): it
  is skipped, with a warning.
- "From today" lists: the build's day decides without JavaScript; with it, the visitor's day
  does (specs/039-dated-lists).

## Requirements

### Functional Requirements

**Models**

- **FR-001**: A site admin MUST be able to define a model with a name, a label per
  language, a detail template, a list of fields and a list of channels, kept in the site's
  configuration where templates are.
- **FR-002**: A field MUST have a name, a label per language, a type, whether it is
  required, and whether it is translated. Types: text, rich text, image, link, date, date
  and time, number, yes/no, option (with its list of values), tags.
- **FR-003**: A model MUST name the fields that serve as the page's title, description,
  share image and date (used for `<head>`, lists and search); by default the fields named
  title, description, image and date.
- **FR-004**: Model names and field names MUST be stable keys (lowercase, no spaces); labels
  are what people read.
- **FR-004a** (added 2026-11-24, owner): The site admin MUST be able to create, change and
  delete a model in the console (advanced options), with no Sheet or file to edit: its labels,
  template, roles, fields (added, removed, renamed, reordered, retyped) and channels. Before a
  change reaches items already written, the console MUST say what it does to them (values
  lost, values the new type refuses, required values missing). A renamed field MUST be renamed
  in every item and in the template's bindings; a removed one MUST leave them. A model with
  items MUST NOT be deleted. A channel's parent page whose template does not take the model
  MUST be told to take it.

**Items**

- **FR-005**: An item MUST be one file holding all its field values, with nothing of it in
  a page or settings file.
- **FR-006**: An item MUST live in its model's folder of the site's items, in any subfolder
  the editor chooses there; its one table is named after the model, and a mismatch warns.
  (Narrowed from "any folder" on 2026-11-23, owner's OK: the model and address must be
  known without reading every item.)
- **FR-007**: An item's slug MUST be its file name, as a page's is.
- **FR-008**: With languages, items MUST follow the site's language rule for content
  (a folder per language, translations linked); fields not marked translated MUST be
  shared by all languages of an item.
- **FR-009**: On a Git site, an item MUST be a readable file with the same values, through
  the storage layer, with no difference in behaviour.

**Editing**

- **FR-010**: The console MUST list items per model, with search, and create, edit, move
  and delete them through a form generated from the model's fields, with the input kind
  of each type and the same rules (required, option values, date format).
- **FR-011**: The form MUST NOT save invalid values; outside the console, invalid values
  MUST NOT break the build (see FR-020).
- **FR-012**: Creating an item MUST NOT require choosing a template, placing a component
  or creating a page.
- **FR-013**: The preview MUST show an item's detail page as the build makes it.
- **FR-014**: Editing items MUST follow the folder's sharing rights, as pages do.

**Detail pages**

- **FR-015**: For each item and each valid channel, the build MUST make one detail page
  as a child of the channel's parent page, laid out by the model's detail template.
- **FR-016**: A detail template MUST be able to bind a locked component's field to an item
  field, once, in the template; every page of the model shows its own item's values there.
  The binding MUST check the kinds match (an image field to an image, rich text to rich
  text) and warn otherwise.
- **FR-017**: A detail template MAY hold locked fragments (header, footer) and other locked
  components as any template does.
- **FR-018**: A template MUST be able to list the models allowed as children of pages made
  from it; a channel whose parent page does not allow its model MUST make no pages.
- **FR-019**: A model MUST have at most one channel per site; extra ones are ignored with a
  warning.
- **FR-020**: Every invalid or missing value, broken binding, missing template, missing
  parent page and slug clash MUST produce a warning with an `editor.warning.<code>` text in
  every locale, and the build MUST go on with the rest of the site.

**Lists and data**

- **FR-021**: The page list component MUST be able to take items of a model on this site,
  sorted by any field of a sortable type, filtered by an option, tags, yes/no or date
  field ("from today", "until today"), and limited.
- **FR-021a**: Items MUST be groupable three ways for lists: by a subfolder of their
  model's folder (with its subfolders; never part of the address), by a field or tag (a
  tag may select items of several models), and by a selection picked by hand, shown in
  the picked order.
- **FR-022**: The build MUST publish the items of each model that have a page on the site
  as `/data/<model>.json`, with their field values and their address on that site.
- **FR-023**: Detail pages MUST appear in the site's search, sitemap and breadcrumb as
  children of their parent, unless FR-025 leaves them out. They are never in menus: a model
  may have hundreds of items (decided while building, 2026-11-23).

**Several sites and SEO**

- **FR-024**: When a model has channels on several sites, exactly one MUST be canonical;
  an item MAY override it with another of the model's channels.
- **FR-025**: A non-canonical detail page MUST carry a canonical link to the canonical
  address and MUST be left out of its site's sitemap.
- **FR-026**: Translations of an item MUST be linked as language alternates, not treated as
  duplicates.

**Unchanged**

- **FR-027**: Pages made of components, their templates, settings and the build of sites
  without models MUST behave exactly as before.

### Key Entities

- **Model**: name, labels, detail template, the fields that play title, description,
  image and date, fields, channels.
- **Field**: name, labels, type, required, translated, option values.
- **Channel**: site, parent page, canonical or not.
- **Item**: model (from its table), slug (file name), field values, language, optional
  canonical channel.
- **Detail page**: generated, one per item and channel; not stored.
- **Binding**: in a detail template, a locked component's field taking an item field.

## Success Criteria

### Measurable Outcomes

- **SC-001**: An editor with no training creates an event, from the console's first screen
  to seeing its finished page in preview, in under 3 minutes.
- **SC-002**: A site admin defines a new model with 6 fields, its template and channel, in
  under 15 minutes, with no developer and no code.
- **SC-003**: 100% of the detail pages of a model share the same layout; no editor action
  can change it.
- **SC-004**: No item has two addresses within one site, and every page that repeats an
  item on another site declares the canonical address (checked by a test over a
  two-site build).
- **SC-005**: An invalid value in any item never stops a build; it shows as a warning
  naming the item and the field.
- **SC-006**: Every existing starter and the Senda sample build byte for byte as before.

## Not in scope

- Editable containers in a detail template (free components added per item): done in
  specs/041-item-free-content.
- References between items (an event pointing at its venue item): done in
  specs/040-item-references. Nested items stay out.
- A headless API beyond the published JSON. (A model without channels is allowed: its
  items have no detail page and appear only in the data of the site that holds them.)
- MCP tools and AI chat operations for items: done in specs/038-agent-items.
- Scheduled rebuilds so "from today" lists update by themselves: solved without rebuilds in
  specs/039-dated-lists.
- Turning existing collections (Sheets of rows) into models: done in
  specs/042-collection-to-model; collections keep working as they are.

## Assumptions

- Several sites sharing items means sites built together (`build-all`) whose content can
  be read by each other's build; the item lives in the content of one site.
- The demo site and one starter (events, for instance the restaurant's or the NGO's) gain a
  model, so the feature is visible and tested end to end.
- Date and date and time values are stored as ISO text; the console shows them in the
  person's locale.
- Model and template changes apply at the next build, as template changes do today.
- `docs/design/core-model.md` gains a section on models; where it and this spec disagree
  after approval, the model document is updated.

## As built (2026-11-23)

- Detail pages are entries of the site's page list (`item-pages.js`, appended in
  `site-languages.js`), so breadcrumb, lists, search, sitemap, alternates, the cache and the
  preview treat them as pages. Models are global for the cache: changing one rebuilds the site.
- Item fields reach a template's locked components through the `fields` column
  (`item-binding.js`); rich text takes the title as the component field's heading.
- Lists (`item-lists.js` in `list-pages`): `model`, field sort, `filter` with `today`, a group
  folder, a tag across models, and links picked by hand.
- Console: a Content section (`author/content.js`) lists models and items by folder and edits an
  item in a form from its model (date, date and time, number, yes/no, choice, tags, text, rich
  text, link, image from the site's images); values checked by the same rules as the build
  (`author/model.js` `itemValueError`). Moving or renaming a page moves the channels under it.
- Several sites: `item_sources` in `conf/site`; `build-all` gives each site the others' stores.
  The local CMS (`npm run cms`) builds one site at a time, so there a site shows only its own
  items and a canonical address on another site is not known.
- An item that becomes incomplete takes its page off the published site at the next
  incremental build (the page is in the report's `removed`); it was a real gap, found by a
  test (2026-11-24).

## As built, second part (2026-11-24)

The owner asked for what was left out, and for models made in the console (FR-004a):

- Models in the console (`author/model-editor.js`, `src/author-models.js`): New type and Edit
  type in the Content section (advanced options); labels per site language, template, roles,
  fields, channels with the parent page picked from the site. Saving shows the impact first
  (`model-impact`), renames item rows and template bindings (`relabel` in both page writers),
  takes removed fields out of items, and adds the model to a parent's `allowed_models`. A
  model with items is refused (`model_has_items`).
- Refusals of items and models reach the console with the field or setting at fault (they
  were a bare `failed` before).
- Translate for items: each item shows its other languages, Open or Translate (a copy in the
  other language's folder, `item-translate`). Items are listed by their title.
- The list dialog (`list-pages`) offers Chosen by hand: pages and items picked in the page
  window (items under their parent page), reordered and removed; written as links to their
  address, which the build resolves as it does a link to the file.
- The template editor: a Content types button (`allowed_models`) and, on a template of a
  model, the item fields each locked component shows. Saving a template's structure kept no
  bindings before (the `fields` column was dropped); it does now.
- The NGO starter (Rio Vivo) has its volunteer days as the content type `event`, with the
  detail template `event`, eight items (two languages) and the Volunteer page listing them;
  starters carry `conf/models/` and `items/` to folders, the gallery and Drive.
- Checked by hand: the demo (models, impact, rename, new type, list picker, template
  bindings) and the NGO starter as a folder site (form, photo asset, languages, save).
  Not checked by hand: a Drive copy of Senda with a model.
