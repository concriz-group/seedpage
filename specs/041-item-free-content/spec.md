# Feature Specification: An item's page with components of its own

**Feature Branch**: `041-item-free-content`
**Created**: 2026-11-24
**Status**: Implemented
**Input**: Follow-up named in specs/037-content-types "Not in scope": editable containers in
a detail template (free components added per item).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The admin leaves room on the detail template (P1)

The admin adds an editable container to the model's template (below the facts, say). Every
item's page keeps its fields where the template binds them, and gets that container for
components of its own.

### User Story 2 - The editor adds components to one item's page (P1)

In the item's form, "Edit its page" opens its page in the page editor: the bound
components are shown locked, the container takes components by drag and drop, as on any
page. The item's fields stay in the form.

**Independent test**: with `more` editable on `event-detail`, the jazz festival's file
holds a quote after its table and a `more` marker; its page shows the quote below the
facts; the blues night gets one from the editor and shows it.

### Edge Cases

- An item without components of its own: no marker, no warning; the editor writes the
  marker with the first component, after the fields table.
- A template without editable containers: other content in an item's file still warns
  `item_extra_content`; no "Edit its page".
- An item's page has no Heading 1 (its title is a field) and no Doc check.

## Requirements *(mandatory)*

- **FR-001**: An item's page MUST use its model's template in the build and in the editor.
- **FR-002**: Blocks of an item's file other than its table MUST fill the template's
  editable containers, as a page's do.
- **FR-003**: The page editor MUST open an item's page by its address and write components
  into the item's file without touching its table.
- **FR-004**: The item form MUST offer "Edit its page" when the template has editable
  containers and the item has a page.

## Not in scope

- Per-item layout (spans) of those components: item pages have no settings Sheet; the
  template's layout applies.
