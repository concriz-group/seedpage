# Feature 073: menus by section

Phase 1 of the documentation plan (`docs/design/documentation.md` §4, two-level side menu):
a guide's menu lists many pages, in its own order, without showing all of them at once.

## Requirements

- FR-001 Manual menus: a listed page whose address is inside the section of a page listed
  before it goes into that page's submenu, in the order written (up to the menu's maximum
  depth); a written submenu replaces the one made from the folder. The home is never a section.
- FR-002 New `nav` setting `open`: `all` (default) or `current`, where only the submenus on
  the way to the page being shown stay open. Other values warn (`invalid_nav_setting`).
- FR-003 The pager reads the same menu, written submenus included, so previous and next
  follow the guide's order.
- FR-004 `open` is a field of the nav dialog, labelled in every locale.
