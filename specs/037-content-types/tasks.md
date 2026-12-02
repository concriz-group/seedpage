# Tasks: Content types

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: test-first is the constitution's rule (IV): every task starts with a failing
test in the `*.test.js` beside the module it names, then the code, then
`npm run test:coverage` green (≥ 90). Every new warning code and console text goes into
every `locales/*.json` (English first) in the same task.

## Phase 1: Setup

- [X] T001 Demo fixture for the feature in fixtures/site-fake.js: model Sheet `conf/models/event` (tabs `model`, `fields`, `channels` exactly as contracts/model-and-item-formats.md), template `conf/templates/event-detail` with the `fields` column, template `listing` with `allowed_models | event`, page `pages/events` using `listing`, items `content/items/event/2027/jazz-festival`, `…/2027/blues-night` (future), `…/2026/old-gig` (past), `…/2027/draft` (title empty); helpers in fixtures/docs-builder.js for an item Doc (one keyed table named after the model)
- [X] T002 [P] Byte-identity guard in src/pipeline.test.js: building the demo site *without* `conf/models` and `content/items` gives the same files as `main` (SC-006, FR-027); kept green through every phase

## Phase 2: Foundational (models and items are read)

- [X] T003 [P] `modelSheet(tabs, { name, componentTypes, languages })` in src/model-sheet.js: name `^[a-z][a-z0-9-]*$`, not a component name (`model_named_like_component`); `label` and `label:<tag>`; `template` (required); roles `title_field`, `description_field`, `image_field`, `date_field`, `tags_field` defaulting to `title`, `description`, `image`, `date`, `tags` and ignored when not a field; fields with name `^[a-z][a-z0-9_-]*$`, type one of `text, richtext, image, link, date, datetime, number, boolean, option, tags` (else `unknown_field_type`, treated as text), `required`, `translated` (default yes for text, richtext, link, image; no for the others), `options` (comma list; empty on an option → `option_without_choices`), unique names (`duplicate_model_field`); channels `site | parent | canonical`, at most one per site (`duplicate_channel`), one canonical across sites (default the first, `no_canonical_channel` when several sites and none marked)
- [X] T004 [P] Discover `conf/models/*` and `content/items/**` in src/discover-site.js: `siteMap.models { name: entry }`, `siteMap.items [{ fileId, model, path, slug, modifiedTime }]` with the model from the first folder below `items/` (below `items/<lang>/` on multilingual sites), byId kind `item`; same through src/files-store.js (`.json` files) — tests in src/discover-site.test.js and src/files-store.test.js
- [X] T005 Models in the site context in src/site-context.js: parse every model with `modelSheet`, warnings to the site; templates parsed with `allowed_models` (src/template-sheet.js, `template` tab, comma list) and the `fields` column kept raw per structure node; no `template_without_editable_container` for a template a model names
- [X] T006 [P] Value rules once in author/model.js: `itemValueError(field, value)` and `parseItemValue(field, raw)` for date `YYYY-MM-DD`, datetime `YYYY-MM-DDTHH:MM` (space accepted), number (`.` or `,` decimal), boolean (yes/no as `isYes`), option (one of the options, case-insensitive), tags (comma list); tested from src/author-model.test.js
- [X] T007 `itemFields(parsed, model, { assets, tags })` in src/item-fields.js: the one table named after the model → typed values via T006; image by cell or asset name (src/asset-names.js), link by cell or site path, richtext as the cell's HTML; `item_model_mismatch` (table name ≠ folder model, folder wins), `item_extra_content` (other tables or text), `unknown_item_field` (kept, not shown), `invalid_item_value { field, type }` (value empty), `item_missing_required` (item marked incomplete)

**Checkpoint**: models and items are mapped and parsed; nothing is built from them yet.

## Phase 3: User Story 1 - the admin models a kind of content (P1) 🎯 MVP

**Goal**: each valid item of a model with a channel on this site has a detail page under the channel's parent, laid out by the model's template with its locked components showing item fields.
**Independent test**: build the demo; `/events/jazz-festival/` exists with hero (cover, title), facts (start, venue, price), breadcrumb Home › Events › Jazz Festival; `draft` has no page.

- [X] T008 [US1] `itemPages({ items, models, pages, site, languages })` in src/item-pages.js: one entry per valid item × this site's channel, `{ fileId, path: 'items/' + item.path, address: parent.address + slug + '/', slug, language, local, item: { model, fileId } }`; parent missing → `channel_without_parent`; model without template → `unknown_model_template`, no pages
- [X] T009 [US1] Append detail pages to the page list in src/site-languages.js (after placement, so they are never `page_without_parent`) and give them settings in src/pipeline.js `settingsOf`: template from the model, no page settings Sheet, properties from the item's roles (title, description, og image, date, tags); stamps so the cache plan rebuilds an item page when the item, its model or its template change (models in `global`)
- [X] T010 [US1] `bindItem(nodes, { template, model, values, componentSpecs, t, locale })` in src/item-binding.js: parse `component_field=item_field[,…]` separated by `;`; values by component field name turned into rows with author/model.js `rowsOf`; several fields into one richtext: the title role as a heading at the component field's `title` level, others as paragraphs; items-form components (`items=start,venue`) as `[label in page language, value]`; dates and numbers formatted with `Intl` for the page's locale; kind check image↔image, link↔link, the rest → text/richtext, else `invalid_binding` and empty
- [X] T011 [US1] Detail pages in src/build-page.js: read the item (`store.page`), `itemFields`, then `bindItem` on the composed nodes before `prepareTree`; page title from the title role for src/head.js and the render; deps include the item and model files
- [X] T012 [P] [US1] Summaries of detail pages in src/page-summary.js: title, description, image, date, tags from the roles, plus `model` and typed `fields`; menus, teasers and breadcrumb read them unchanged
- [X] T013 [US1] Build tests on the demo in src/pipeline.test.js: detail page markup, breadcrumb, nav under Events, search index and sitemap include detail pages, `draft` absent with `item_missing_required`, `price` "cheap" → empty with `invalid_item_value`, an incremental build after changing one item rebuilds only that page and pages listing it

**Checkpoint**: MVP: a model and its items give finished pages; the T002 guard is still green.

## Phase 4: User Story 2 - the editor creates an item and gets a page (P1)

**Goal**: Content › Event › New → a form from the model → save → preview shows the detail page.
**Independent test**: `npm run author:demo`, create "Blues Night II", required title enforced, preview at `/events/blues-night-ii/`.

- [X] T014 [P] [US2] Reads in src/author-read.js and src/author-routes.js per contracts/author-api.md: `models`, `items?model=`, `item?id=` (values in the console's shapes, `valid`, `warnings`, `canWrite` from the folder's rights)
- [X] T015 [US2] Writes `createItem`, `saveItem`, `moveItem`, `deleteItem` on the write interface in src/author-write.js: Drive through src/doc-edits.js (a Doc with one named table, rows `field | value`; new subfolders allowed under the model's folder), refused with `invalid_item_value` / `item_missing_required` by `itemValueError`; tests in src/author-write.test.js with src/docs-fake.js
- [X] T016 [P] [US2] The same writes for folder sites in src/files-pages.js and src/files-drive.js (page JSON with one entry named after the model); one commit per operation on Git sites through src/site-sync.js; tests in src/files-write.test.js
- [X] T017 [P] [US2] Form input kinds `date`, `datetime`, `number`, `boolean`, `tags` in author/dialogs.js beside text, richtext, image, link, option; errors shown under the field from `itemValueError`
- [X] T018 [US2] Content section in author/content.js (mounted in author/console.js side menu, browsed with author/browser.js): one entry per model, items list with search and "incomplete" state, New (folder, name), edit in the generated form, move, delete (Drive trash), preview through the existing `only` render; read-only for folders without rights; texts `author.content.*` in every locale
- [X] T019 [US2] Models in the Content section (advanced options): changed by the owner (FR-004a) from read-only to made, changed and deleted there, with the impact on items shown first (author/model-editor.js, src/author-models.js)

**Checkpoint**: an editor makes items without touching templates or components.

## Phase 5: User Story 3 - lists by typed fields (P1)

**Goal**: `list-pages` picks items of a model, sorts and filters by fields, and groups them three ways: by subfolder, by field or tag, by hand.
**Independent test**: list `model event`, `sort start`, `filter start >= today` shows jazz-festival and blues-night, nearest first, not old-gig; `folder 2027` shows only the 2027 events; a manual list of blues-night then old-gig shows them in that order.

- [X] T020 [US3] Options `model`, `filter` and `folder` in src/components/list-pages.js (`editor.fields`, `model` with `source: 'models'` offered by author/model.js choices) and in src/resolve-components.js `resolveListPages`: with `model`, candidates are that model's detail pages in the page's language; `folder` is then a group: a subfolder below the model's folder (`festival-2027`, `festival-2027/**` with its subfolders), never part of the address; `sort` by a field (`-` for descending), compared by type; `filter` with `=`, `!=`, `>=`, `<=`, `>`, `<` and `today`; `tag` matches a `tags` field (the model's tags role) as it matches page tags, across models when `model` is left out; unknown field → `unknown_list_field`; model with no channel here → empty list and `empty_list_pages` naming the model; build date injected as `now` through src/pipeline.js
- [X] T021 [US3] Manual selection in `list-pages`: an `items` part of links to items or pages (rows with one link each, written in the Doc as links to the item's file; on folder sites `cms-ref:` references), shown in the written order, unaffected by sort and filter, `limit` still applied; a link to an item without a page on this site warns `item_not_on_site` and is skipped; the console's list dialog offers an item picker (author/dialogs.js) filtered by model
- [X] T022 [P] [US3] `/data/<model>.json` in src/pipeline.js: valid items with a page on this site (or all valid items when the model has no channel), `[{ slug, url, ...fields }]` typed (numbers, booleans, ISO dates, rich text HTML, image URLs as published); clash with a collection of the same name → model wins, `model_data_clash`; republished when an item changes
- [X] T023 [US3] Demo page `events` lists upcoming events and the home page the latest three; build tests in src/pipeline.test.js for both, for a filter on `category = jazz`, for `folder 2027`, and for a manual selection

## Phase 6: User Story 4 - where detail pages may live (P2)

**Goal**: channels only under pages whose template allows the model; one address per item per site.
**Independent test**: point the channel at `about` (template `page`, no `allowed_models`): no detail pages, `model_not_allowed`.

- [X] T024 [US4] Channel checks in src/item-pages.js: parent's template must list the model in `allowed_models` (`model_not_allowed`); second channel of a model for one site ignored (`duplicate_channel`, from T003); item slug equal to a real child page → page wins, `item_slug_taken`; two items with one slug under one parent (different subfolders) → first by path wins, `duplicate_item_slug`
- [X] T025 [US4] Parent renamed or moved: detail pages follow at the next build (cache test in src/pipeline.test.js); the author's page move (src/author-write.js) needs no change, asserted by a test
- [X] T026 [P] [US4] The template editor (author/template-editor.js) sets `allowed_models` on a template and, on a locked component of a model's template, which item fields it shows (editable, not only shown); texts in every locale

## Phase 7: User Story 5 - one item on several sites, one canonical address (P3)

**Goal**: an item published on two sites; the non-canonical page declares the canonical address and is left out of its sitemap.
**Independent test**: two demo sites, the second with `item_sources | main`; its `/agenda/jazz-festival/` has `rel=canonical` to the first site's address and is not in its sitemap.

- [X] T027 [US5] `item_sources` in src/site-settings.js; a resolver of site name → read-only store and settings injected into `build` (src/pipeline.js) by src/build-all.js and src/build-runner.js from the site registry / sites.json; unknown name → `unknown_item_source`
- [X] T028 [US5] Other sites' models and items read through their stores; channels naming this site produce detail pages here (src/item-pages.js); the canonical channel's address from its site's `domain` and parent; item row `canonical | <site>` overrides it
- [X] T029 [US5] Non-canonical pages: `properties.canonical` set (src/head.js already honours it) and left out of the sitemap in src/pipeline.js; two-site build test (SC-004)

## Phase 8: Polish & cross-cutting

- [X] T030 Languages: items in `content/items/<lang>/<model>/…`; the same path in another language is the translation; fields not `translated` taken from the main-language item; detail pages get alternates and `hreflang` like pages (src/site-languages.js, src/item-pages.js); `translate_page`-like "Translate" in the Content section copies the item to another language folder; tests in src/multilingual.test.js
- [X] T031 [P] `editor.warning.<code>` for every code in contracts/model-and-item-formats.md in every `locales/*.json`; src/i18n.test.js catalog test green
- [X] T032 [P] docs/design/core-model.md: a section "Models and items" (concepts table rows, Drive layout `conf/models`, `content/items`, binding, channels, allowed models, canonical); README.md module table rows for model-sheet, item-fields, item-pages, item-binding, author/content.js; CLAUDE.md folder list
- [X] T033 One starter with a model (events or news) in its package (src/starter-files.js data), so the feature shows in the gallery and the wizard; starter build test
- [ ] T034 Quickstart run by hand (quickstart.md): demo in the browser and a folder site done (2026-11-24); a Drive copy of Senda still to do; notes under "As built" in spec.md

## Dependencies

- Phase 1 → Phase 2 → US1 (Phase 3) → US2, US3, US4 (any order, each independent of the others) → US5 → Polish.
- T002 stays green throughout. T006 before T007, T015, T017. T008 before T009–T011, T024, T028. T020 and T021 need T012 (summaries carry fields and the item's folder).

## Parallel examples

- Phase 2: T003, T004, T006 together (different files).
- US1: T012 beside T010 once T008 is in.
- US2: T014, T016, T017 together; T018 after T014 and T017.
- US3: T022 beside T020 and T021.
- Polish: T031, T032 together.

## Implementation strategy

1. MVP = Phases 1–3: models and detail pages, editing the Sheet and Doc by hand. Demo-able.
2. US2 (console) and US3 (lists) next: together they are the editor's full flow.
3. US4 hardens the tree; US5 only when a group of sites needs it.
4. Each phase ends with `npm run test:coverage` green and is committed on its own
   (one-line messages, e.g. `Add content models read from conf/models`).
