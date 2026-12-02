# Data Model

## Component description (`component.editor`)

| Field | Meaning |
|---|---|
| `fields` | `[{ name, kind, required? }]`; kind is `text`, `richtext`, `image`, `link`, `list` or `option` |
| `variants` | variant words the component understands (may be empty) |
| `example` | rows of cells; a cell is a string, `{ image: alt }`, `{ link: text, href }` or `{ list: [string] }` |

Texts (catalog keys, every locale):
- `component.<name>.purpose`, which is required;
- `component.field.<field>`, shared across components;
- `component.variant.<variant>`, shared, overridden by `component.<name>.variant.<variant>`.

## Catalog entry (service answer, panel and library)

| Field | Meaning |
|---|---|
| `name` | what the editor writes (`teaser`, `trip-teaser`) |
| `base` | the core component it renders as (same as `name` for core) |
| `fixed` | variants always applied (derived components) |
| `variants` | variant words the editor may add (from the base) |
| `defaults` | derived defaults (`{ action: 'See trip' }`) |
| `fields` | from the base |
| `example` | the base's example rows |

Texts are not in the answer: the extension translates the keys with its own catalogs.
