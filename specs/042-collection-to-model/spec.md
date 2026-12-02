# Feature Specification: A collection turned into a content type

**Feature Branch**: `042-collection-to-model`
**Created**: 2026-11-24
**Status**: Implemented
**Input**: Follow-up named in specs/037-content-types "Not in scope": turning existing
collections (Sheets of rows) into models.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The admin turns a collection into a content type (P1)

In the Data section, with advanced options on, a collection has "Make it a content type".
A dialog asks for the type's name (the collection's, unless a component has it: products
becomes product), its label, its template and, optionally, the page its items go under.
The console makes the type, a field per column, and an item per row; the items then live
in Content, each with its page when a parent was chosen.

**Independent test**: on the shop starter, the English products become the type `product`
under Help: 8 items, `/en/help/serving-bowl/` built, the photo an asset, Featured yes/no;
the collection file unchanged.

### Edge Cases

- Column types are read from the values: image (by label or file names), date, date and
  time, number, yes/no, link (an address), text with several lines as formatted text,
  else text. A column empty everywhere is text.
- The title is the column named title or name (in several languages), else the first text
  column; it is required only when every row has one.
- Field names from labels, made valid and unique; item names from titles, unique
  (`bowl`, `bowl-2`); empty rows are skipped.
- A name taken by a type or a component, or a parent that is no page: refused in the
  type editor's words.
- A site in several languages: the same collection of every language is converted at once
  (specs/043-ready-types).

## Requirements *(mandatory)*

- **FR-001**: The conversion MUST go through the console's own type and item operations,
  so their checks apply.
- **FR-002**: The collection MUST be left as it is; pages that show it keep working.
- **FR-003**: Pictures named in the collection MUST become the site's assets when they
  are there.

## Not in scope

- Changing the pages that show the collection; the admin moves them to lists of the type.
