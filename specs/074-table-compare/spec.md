# Feature 074: comparison tables

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): comparison tables
show yes and no as marks.

## Requirements

- FR-001 New `table` variant `compare`: a body cell whose whole text is yes or no, in
  English or in the site's language (`site.table.yes`, `site.table.no`), becomes a mark.
- FR-002 Markup `<span class="table__mark table__mark--yes|no">` holding the word in a
  `visually-hidden` span; the drawn mark (a check or a cross) is CSS content with empty
  alternative text, so screen readers read the word once.
- FR-003 Header cells and other cells are unchanged; without the variant nothing changes.
