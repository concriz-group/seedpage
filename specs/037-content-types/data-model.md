# Data model: Content types

Formats in [contracts/](contracts/); decisions in [research.md](research.md).

## Model (`conf/models/<name>`)

| Attribute | Rules |
|---|---|
| name | the file's slug; `^[a-z][a-z0-9-]*$`; not a component name (`model_named_like_component`) |
| label, label per language | from the `model` tab; default the name |
| template | a template of the site; missing → no detail pages, `unknown_model_template` |
| title_field, description_field, image_field, date_field, tags_field | field names; defaults `title`, `description`, `image`, `date`, `tags`; a name that is not a field is ignored |
| fields | ordered list of Field; at least one; names unique (`duplicate_model_field`) |
| channels | list of Channel |

## Field

| Attribute | Rules |
|---|---|
| name | `^[a-z][a-z0-9_-]*$` |
| type | `text`, `richtext`, `image`, `link`, `date`, `datetime`, `number`, `boolean`, `option`, `tags`; unknown → `unknown_field_type`, treated as text |
| label, label per language | default the name |
| required | yes/no |
| translated | yes/no; default yes for text, richtext, link, image; no for the others |
| options | for `option`: comma list; empty → `option_without_choices` |

## Channel

| Attribute | Rules |
|---|---|
| site | empty or `self` = this site; otherwise a site name (R10) |
| parent | a page path without language (`events`, `news/local`) |
| canonical | yes/no; exactly one canonical channel per model across sites, default the first |

At most one channel per (model, site): later rows ignored, `duplicate_channel`.

## Item

| Attribute | Source |
|---|---|
| fileId | store id of the file |
| model | first folder under `items/` (or `items/<lang>/`) |
| path | Drive path under `items/`, e.g. `event/2027/jazz-festival` |
| slug | file name slug |
| language | the language folder (multilingual sites) |
| values | typed values from the one table (item-fields.js) |
| canonical | optional row `canonical | <site>` overriding the model's canonical channel |

Translation: the same `path` in another language folder. Fields not translated are taken
from the main-language item.

States: *valid* (all required present) → has detail pages; *incomplete* (a required field
empty or invalid) → no page, not in lists or JSON, warning.

## Detail page (generated, not stored)

`{ fileId: item.fileId, path: 'items/' + item.path, address: parent.address + slug + '/', slug, language, local, item: { model, fileId } }`
merged into `languages.pages`. Its settings are the model's: template from the model, no
page settings Sheet; layout from the template only.

## Binding (template `structure`, column `fields`)

`<component field>=<item field>[,<item field>…]` separated by `;`. Only on locked
components (not containers or fragments) of any template; meaningful on a model's template.

## Summary of a detail page (page-summary.js)

As a page's (`title, description, image, date, tags, hidden=false, noindex=false`) plus
`model` and `fields` (typed values) for lists.

## Site settings

`conf/site` new optional key `item_sources`: comma list of site names (R10).

## Template

`template` tab new optional key `allowed_models`: comma list of model names.
