# Research: Content types

Decisions taken while planning, against the code on `main` (7167930).

## R1. An item's detail page is a page of the site, not a second pipeline

- **Decision**: after `siteLanguages` places the pages, each item × channel of this site
  becomes one more entry of `languages.pages`: `{ fileId, path, address, slug, language,
  local, item: { model, fileId } }`, its address the parent page's address plus the item's
  slug. Everything that walks pages (nav, breadcrumb, `list-pages`, teasers, search index,
  sitemap, alternates, the cache plan, `only` renders for the preview) then sees detail
  pages with no change.
- **Rationale**: one source of truth for the page tree (constitution II); the parent's
  address, breadcrumb and navigation come for free (FR-015, FR-023); incremental builds
  work because an item has a file stamp like a page Doc.
- **Alternatives**: a separate loop in `pipeline.js` for items (duplicates head, render,
  cache, sitemap and search; rejected); writing real page Docs for items (a page file per
  item, the AEM weakness the spec rejects).

## R2. Where items live: `content/items/<model>/…`, free subfolders

- **Decision**: items are under `content/items/` (with languages
  `content/items/<lang>/`), first folder = the model's name, any subfolders below it for the
  editor's own organisation (`items/event/2027/jazz-festival`). The table name in the item
  is checked against the folder (warning `item_model_mismatch` when they differ; the folder
  wins).
- **Rationale**: the build must know an item's model and address from the folder listing
  alone (`store.map()`), without reading every item, for menus, lists, the sitemap and the
  cache plan. Reading each item first to learn its model would read every item on every
  build. Subfolders below the model keep most of the "any folder" freedom of WEM.
- **Deviation from the spec**: FR-006 says "any folder of the site's content that is not
  reserved". This plan narrows it to any folder *under the model's folder in
  `content/items/`*. To confirm with the owner before tasks.
- **Alternatives**: any folder, model from the table name (reads every Doc each build, or a
  second cache of models per file; rejected for cost and complexity); model in Drive
  `appProperties` (Drive only, not readable in a files site; rejected).

## R3. An item is a Doc (or JSON file) with one keyed table

- **Decision**: the item is a page-shaped file whose content is one table named after the
  model, rows `field | value`, read by the existing `store.page(id)` (Docs:
  `parseDocBlocks`; files: the page JSON with one entry `{ name: "<model>", rows }`). A
  Heading 1, other tables or text are ignored with the warning `item_extra_content`.
- **Rationale**: no new reader; the Docs and files adapters already return blocks with
  keyed rows; rich text and images in cells work as in components; Git merge by component
  (`json-merge.js`) treats the item as one component.
- **Alternatives**: a Sheet row per item (poor for rich text and images; that is what
  collections are); a Sheet per item (new reader, rich text lost).

## R4. Values and validation

- **Decision**: `item-fields.js` turns the keyed rows into typed values with the model:
  text (plain), richtext (the cell's HTML, as components), image (image cell or asset
  name, through `asset-names`), link (link cell or site path), date `YYYY-MM-DD`,
  datetime `YYYY-MM-DDTHH:MM` (a space accepted), number (`.` or `,` decimal), boolean
  (`isYes`), option (one of the field's options, compared case-insensitively), tags
  (comma list, resolved through `tags.js` like page tags). Invalid → empty plus
  `invalid_item_value { item, field, type }`; required empty → the item gets no page
  (`item_missing_required`). Unknown rows → `unknown_item_field`, value kept in the file.
- **Rationale**: one parser for build, lists, JSON and the console's checks (the console
  form uses the same rules from `author/model.js`, see R8).

## R5. Binding item fields into the detail template

- **Decision**: the template's `structure` tab gets a `fields` column on locked components:
  `image=cover; text=title,description; link=ticket`. Left: the component's field name
  (`editor.fields`); right: one or more item fields. The build fills the locked component's
  values by name and turns them into rows with the editor's own converter
  (`author/model.js` `rowsOf`, already reused by `mcp-components.js`), so any component
  with an `editor` works, with no component code changed. Several item fields into one
  rich text field: the title field as a heading of the level the component field declares
  (`title: 1` in hero), other fields as paragraphs. Items-form components (`facts`) take
  `items=start,venue`: one item per field, `[label, value]`, the label in the page's
  language.
- **Kind check** at build: image↔image, link↔link, text/richtext/date/number/option/tags →
  text or richtext (dates and numbers formatted for the page's locale with `Intl`);
  mismatches warn `invalid_binding` and are left empty.
- **Rationale**: binding once in the template (spec FR-016), no per-page work, no new
  component (owner's point against AEM).
- **Alternatives**: a special `item-field` component (a component per field on the
  template; heavier for admins, worse markup); Liquid placeholders in templates (templates
  are Sheets, not markup; rejected by core-model).

## R6. Page title, `<head>` and summaries of a detail page

- **Decision**: the model's `title_field`, `description_field`, `image_field`,
  `date_field`, `tags_field` (defaults `title`, `description`, `image`, `date`, `tags`) feed
  the same `summarize` output and `headTags` properties a page has. A summary of an item
  also carries `model` and its typed `fields` (for lists).
- **Rationale**: lists, teasers, menus, search and SEO checks treat items as pages.

## R7. Lists by typed fields

- **Decision**: `list-pages` gains the options `model`, `sort` by a field (`start`,
  `-date`), `filter` (`category = jazz`, `start >= today`, `start < today`, `featured = yes`)
  next to its `folder`, `sort`, `limit`, `tag`. With `model`, candidates are the detail
  pages of that model in the page's language (no folder prefix). "today" is the build's
  date, injected (`now`) for tests. Comparison by type (dates, numbers, text with
  `localeCompare`). A filter on a field that is not filterable warns.
- **Groups** (owner, 2026-11-23): three ways, as in AEM and WEM. *Folder*: with `model`,
  `folder` names a subfolder of the model's folder (`festival-2027`), its subfolders
  included; the folder organises and selects but is never in the address. *Field or tag*:
  `filter` on an option field, `tag` on the model's tags role, across models when `model`
  is left out (one folder cannot mix models; tags can). *By hand*: an `items` part of
  links to items (or pages), kept in the written order, not sorted or filtered.
- **Rationale**: one list component (no `list-items`); existing modes (cards, teasers,
  dates) render items unchanged because summaries have the same shape.

## R8. The console

- **Decision**: a **Content** section (`author/content.js`), one entry per model, browsed
  with `browser.js` like Fragments and Assets: list with search, New (folder under the
  model's folder, name), edit, move, delete. The form is built from the model's fields by
  the existing dialog code (`author/dialogs.js`) with new input kinds `date`, `datetime`,
  `number`, `boolean`, `tags` beside text, richtext, image, link, option. Validation rules
  live once in `author/model.js` (`itemValueError`), required by the dialog and by
  `item-fields.js` (constitution II).
- **Writes**: `createItem`, `saveItem`, `moveItem`, `deleteItem` on the author write
  interface (Drive: a Doc with one table through `doc-edits`; files: the page JSON;
  Git: one commit per operation as today). Preview: the build's `only` render of the item's
  address, as pages.
- **Models in the console**: read-only in this feature (list of models and their fields;
  "Open in Sheets" behind advanced options). A model editor is a follow-up.

## R9. Channels, allowed models, one channel per site

- **Decision**: `channels` tab rows `site | parent | canonical`. `site` empty or `self`
  means this site. The parent page is a path in `pages/` (language-free; localized like
  page links). Checks: parent missing → `channel_without_parent`; parent's template does
  not list the model in `allowed_models` (template tab key, comma list) →
  `model_not_allowed`; a second channel of a model for one site → `duplicate_channel`;
  item slug equal to a real child page → the page wins, `item_slug_taken`; two items with
  one slug under one parent → first by path wins, `duplicate_item_slug`.
- A detail template has no editable container by design: the warning
  `template_without_editable_container` is not given for a template a model names.

## R10. Several sites (P3)

- **Decision**: a site that publishes items of another site lists that site in its own
  `conf/site` (`item_sources`, names from the site registry or `sites.json`). Its build
  opens those sites' stores read-only, reads their models and keeps channels naming it.
  The canonical address of each item is computed from the canonical channel's site domain
  (its `conf/site` `domain`) and parent. Non-canonical detail pages get
  `properties.canonical` (already honoured by `headTags`) and are left out of the sitemap.
- **Rationale**: the owner of the content declares where it goes (the model's channels);
  the receiving site's admin consents (`item_sources`) and tells the build what to read;
  Drive sharing decides whether the credential can read it (constitution VI, VIII).
- **Alternatives**: one build of several sites at once (couples builds and caches);
  copying items between sites (two sources of truth).

## R11. JSON output

- **Decision**: `/data/<model>.json` per model with detail pages on the site (or items in
  the site when the model has no channel): `[{ slug, url, ...fields }]`, fields in their
  typed JSON form, rich text as HTML, images as published URLs. A collection with the same
  name: the model's file wins, `model_data_clash`.
