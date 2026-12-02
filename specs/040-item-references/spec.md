# Feature Specification: Items that point at other items

**Feature Branch**: `040-item-references`
**Created**: 2026-11-24
**Status**: Implemented
**Input**: Follow-up named in specs/037-content-types "Not in scope": references between
items (an event pointing at its venue item).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The admin makes a field that points at another type (P1)

In the console's type editor the admin gives the event's "Venue" field the type "Another
item" and chooses the type "Place". The Sheet keeps it as `type: item`, `options: place`.

### User Story 2 - The editor picks the place from a list (P1)

In the event's form, Venue is a list of the places (by title, in the event's language).
The event page shows the place's title, linked to the place's page when places have pages
on the site. Changing a place's title changes every event page that names it at the next
build.

**Independent test**: build the events demo with `venue` an item field of `place`: the
jazz festival page links to `/lugares/parque-da-cidade/` with the place's title.

### Edge Cases

- A place without pages on the site: its title, without a link.
- A name that is no complete item of that type: empty, warning `item_reference_not_found`;
  the console and agents refuse it (`invalid_item_value`, error `item`).
- An item field without a type, or naming no type of the site: warnings
  `item_field_without_model`, `unknown_referenced_model`; the console refuses the first.
- Written by hand in a Doc: the place's name, its address or a link to its page all work.
- Lists filter and the published data use the name (`venue = parque-da-cidade`).

## Requirements *(mandatory)*

- **FR-001**: A field type `item` MUST name the model of its items in `options`.
- **FR-002**: Its value MUST be stored as the other item's name (its file name).
- **FR-003**: Detail pages MUST show it as the other item's title, a link to its page in the
  same language when it has one; it binds to link fields, text and the facts list.
- **FR-004**: A page MUST be rebuilt when an item it names changes.
- **FR-005**: The console MUST offer the field type with its target type, and a list of the
  target's items in the item form; writes naming no item MUST be refused.

## Not in scope

- Several items in one field, and items nested inside items.
