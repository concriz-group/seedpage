# Contract: author interface for items

Routes under the existing author API (`author-routes.js`), same origin and sign-in rules.

| Read | Answer |
|---|---|
| `GET models` | `[{ name, label, fields: [{ name, type, label, required, options }], channels: [{ site, parent, address }] }]` |
| `GET items?model=event` | `[{ id, path, slug, title, address, valid, warnings }]` |
| `GET item?id=…` | `{ id, model, path, values: { field: value }, address, canWrite }` |

| Write | Body | Answer |
|---|---|---|
| `createItem` | `{ model, folder, name, values }` | `{ id, address }` |
| `saveItem` | `{ id, values }` | `{ id }` |
| `moveItem` | `{ id, folder }` | `{ id, address }` |
| `deleteItem` | `{ id }` | `{}` (Drive: trash) |

- `values` use the console's value shapes (`author/model.js`: text, richtext paragraphs,
  image, link) plus plain strings for date, datetime, number, boolean, option and a list
  for tags.
- A write with an invalid value or a missing required field is refused with
  `{ code: 'invalid_item_value' | 'item_missing_required', field }`, checked by the same
  `itemValueError` the dialog uses.
- `folder` is relative to the model's folder (`2027`); creating it is allowed.
- Every write goes through the site store's write interface: a Doc batchUpdate on Drive,
  the JSON file on a files site, one commit on a Git site.
