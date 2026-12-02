# Feature Specification: Data Sources

**Feature Branch**: `014-data-sources` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: "Collections in Sheets and static JSON; components bind to them; each collection
is also published as JSON" (`docs/design/components.md` §6.4).

## User Stories

1. **A collection in a Sheet (P1).** An editor keeps products, events or team members in a
   Google Sheet in `content/data/`: one row per item, column names in the first row. A
   page shows them with a component table:

   ```
   cards
   source | products
   limit  | 6
   sort   | -date
   ```

   `cards` makes one card per item from the columns `image`, `title`, `text` and `link`.
   `table` shows every column, with the header as the table head. Editing the Sheet updates
   the pages that use it, and only those.
2. **A collection in a JSON file (P2).** The same with a `.json` file uploaded to
   `content/data/`: an array of objects, or `{ "items": [...] }`.
3. **The collection as JSON (P2).** Every collection is published at
   `/data/<name>.json`, for scripts and other sites.

## Requirements

- **FR-001**: Discovery MUST read `content/data/` (or `data/` in the flat layout). It is
  optional. A Sheet or a `.json` file there is a collection named after its slug.
- **FR-002**: `cards` and `table` MUST accept the keyed rows `source`, `limit` and `sort`
  (a column; `-column` for descending) and replace their rows with the collection's items.
- **FR-003**: In `cards`, `image` may name a file of `content/assets` (with or without its
  extension), a Drive file link or an `https` address. Asset images are processed like
  other images.
- **FR-004**: An unknown source MUST give the warning `unknown_data_source`, and an
  unreadable one `invalid_data_source`. The block then renders its own rows.
- **FR-005**: A page MUST depend on the collections it shows. A changed collection
  rebuilds those pages and republishes `/data/<name>.json`.
- **FR-006**: The component catalog MUST describe the `source` field for `cards` and
  `table`, and every new text MUST be in every catalog language.

## Success Criteria

- **SC-001**: A Sheet of 20 products shows as 20 cards with no Doc per product.
- **SC-002**: Editing one product row rebuilds only the pages showing that collection.
