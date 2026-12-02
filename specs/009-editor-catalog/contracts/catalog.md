# Contract: Site Catalog and Clipboard Table

## `GET /v1/sites/:site/catalog`

- **Auth**: Bearer token, as the other routes. The caller needs Preview rights on the site
  (read access to its rights folder); otherwise `403 forbidden`. Unknown site: `404
  unknown_site`.
- **200**: `{ "components": [entry, ...] }`, sorted by name. Entry as in
  [data-model.md](../data-model.md):

```json
{
  "name": "trip-teaser",
  "base": "teaser",
  "fixed": ["wide"],
  "variants": ["hero", "featured", "wide"],
  "defaults": { "action": "See trip" },
  "fields": [{ "name": "image", "kind": "image" }, { "name": "title", "kind": "text", "required": true }],
  "example": [["image", { "image": "mountain" }], ["title", "Climbing in New Zealand"]]
}
```

## Clipboard table

For entry `trip-teaser` with fixed `wide`:

- **`text/html`**: one `<table>`. The first row has one cell, `trip-teaser (wide)`. Each
  example row follows, one `<td>` per cell:
  - text is escaped;
  - a link is `<a href>` with its text;
  - an image is `[<field label>]`;
  - a list is a `<ul>`.
- **`text/plain`**: the same rows, cells separated by tabs, one row per line.

Pasted into Google Docs, the HTML becomes a table the parser reads as that component.
