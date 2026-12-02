# Contract: model, item and binding formats

## Model Sheet `conf/models/event` (files site: `conf/models/event.json`, same tabs)

`model` (key | value):

| key | value |
|---|---|
| label | Event |
| label:pt-br | Evento |
| template | event-detail |
| title_field | title |
| date_field | start |

`fields` (records):

| name | type | label | label:pt-br | required | translated | options |
|---|---|---|---|---|---|---|
| title | text | Title | Título | yes | | |
| cover | image | Cover image | Imagem de capa | yes | | |
| start | datetime | Starts | Início | yes | | |
| venue | text | Venue | Local | | | |
| price | number | Price | Preço | | no | |
| category | option | Category | Categoria | | no | jazz, rock, family |
| description | richtext | Description | Descrição | | | |

`channels` (records):

| site | parent | canonical |
|---|---|---|
| | events | yes |
| regional | agenda | |

## Item Doc `content/items/event/2027/jazz-festival` (multilingual: `content/items/en/event/…`)

One table, named `event` (with its `cms:<id>` named range like any component):

| event | |
|---|---|
| title | Jazz Festival |
| cover | (image) |
| start | 2027-03-14 20:00 |
| venue | City Park |
| price | 25 |
| category | jazz |
| description | Three nights of local bands… (rich text) |

Files site (`content/items/event/2027/jazz-festival.json`), the page JSON shape:

```json
{ "content": [ { "name": "event", "id": "k9x2", "rows": [["title", "Jazz Festival"], ["start", "2027-03-14 20:00"], ["cover", { "image": "stage.jpg" }]] } ] }
```

## Template `conf/templates/event-detail`

`structure`, with the new `fields` column:

| component_id | component_type | parent | editable | policy | element | fragment | variants | fields |
|---|---|---|---|---|---|---|---|---|
| header | fragment | | | | | header | | |
| breadcrumb | breadcrumb | | | | | | | |
| top | hero | | | | | | | image=cover; text=title,description |
| info | facts | | | | | | | items=start,venue,price |
| footer | fragment | | | | | footer | | |

Parent page's template (`conf/templates/listing`), `template` tab:

| key | value |
|---|---|
| label | Listing |
| allowed_models | event |

## `list-pages` options (Doc table rows)

| list-pages (cards) | |
|---|---|
| model | event |
| sort | start |
| filter | start >= today |
| limit | 6 |

Grouped by folder (a subfolder of `content/items/event/`):

| list-pages | |
|---|---|
| model | event |
| folder | festival-2027 |

By tag, across models (events and news tagged `festival-2027`):

| list-pages (cards) | |
|---|---|
| tag | festival-2027 |

By hand, in this order (each row a link to an item's file):

| list-pages (cards) | |
|---|---|
| Blues Night | |
| Opening concert | |

Filter operators: `=`, `!=`, `>=`, `<=`, `>`, `<`; right side a value or `today`.

## Published JSON `/data/event.json`

```json
[{ "slug": "jazz-festival", "url": "/events/jazz-festival/", "title": "Jazz Festival", "cover": "/assets/stage-800.webp", "start": "2027-03-14T20:00", "venue": "City Park", "price": 25, "category": "jazz", "description": "<p>Three nights…</p>" }]
```

## Warning codes (each with `editor.warning.<code>` in every locale)

`unknown_model_template`, `model_named_like_component`, `duplicate_model_field`,
`unknown_field_type`, `option_without_choices`, `duplicate_channel`,
`channel_without_parent`, `model_not_allowed`, `unknown_item_model`,
`item_model_mismatch`, `item_extra_content`, `unknown_item_field`, `invalid_item_value`,
`item_missing_required`, `item_slug_taken`, `duplicate_item_slug`, `invalid_binding`,
`unknown_list_field`, `model_data_clash`, `unknown_item_source`,
`no_canonical_channel`, `item_not_on_site`.
