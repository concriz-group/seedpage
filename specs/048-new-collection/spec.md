# Feature Specification: New collections in the console

**Feature Branch**: `new-collection`
**Created**: 2026-11-25
**Status**: Implemented

## Why

Data (collections) and Content (types) have different purposes. A collection is a table the
pages show (prices, opening hours, a menu): its columns are its shape, rows are edited in a
grid, and no row has a page. A content type has fixed fields, a form, and may give each item
its own page, translations and filtered lists. Joining them was considered and dropped: a
price table would need a type defined first. The console could only edit collections that
came with the site; this adds making one.

## User Scenarios

1. An editor opens Data, chooses New collection, writes a name (Prices) and its columns, one
   per line (Service, Price). The collection opens empty; they add rows and save. A component
   that reads the `prices` source shows them.
2. On a site with languages, the collection is made in each language with the same columns,
   so the other languages' rows can be written (its translation).
3. A name already used, a name without letters or numbers, no columns or two columns with the
   same name are refused with a message in the editor's language.
4. Each of Data and Content says in one line what it is for.

## Requirements

- **FR-001**: Data has a New collection action asking for a name and columns.
- **FR-002**: The collection is made in every site language (`<lang>/<name>`), empty, with the
  columns given; on Drive a Sheet whose first row names the columns, on a folder site a JSON
  file `{ "columns": [...], "items": [] }`.
- **FR-003**: Refusals: `exists` (in any language), `invalid_name`, `invalid_collection`.
- **FR-004**: A JSON collection's `columns`, when present, give its column order and keep
  columns without values; writing it keeps them.
- **FR-005**: Data and Content show a one-line description of their purpose, in every locale.

## Out of scope

Renaming or removing columns and deleting collections (done in Drive or the file for now).
