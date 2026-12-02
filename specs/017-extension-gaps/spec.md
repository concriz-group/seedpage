# Feature Specification: Extension Gaps

**Feature Branch**: `017-extension-gaps` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: the gaps left by features 015 and 016 (`docs/design/components.md` §6.3):
repeated items in template components, CSS for components declared in Drive, and parts
for the other composite components.

## User Stories

1. **Repeated items (P1).** A pricing table, a timeline or a team list has a variable
   number of entries. The `components` tab gets an `items` column with the fields of one
   entry (`name, price, link:link`); every block row that is not a `field | value` row is
   one item, its cells in that order. The template loops over `items`. The catalog
   example shows two items.
2. **CSS for Drive components (P2).** `conf/components/<name>.css` styles a component
   declared in Drive. It only reaches that component: every selector starts with
   `.<name>`. `@import`, `url(`, `expression(`, escapes and markup are refused with a
   warning, and the file is then left out. Allowed CSS goes into the site stylesheet.
3. **More parts (P2).** `cards` (per card: `media`, `body`, `action`), `hero` (`media`,
   `content`) and `profile` (`photo`, `name`, `roles`, `links`) can be changed part by part,
   like `teaser` in feature 015.

## Requirements

- **FR-001**: `items` uses the field list syntax. A component needs `fields`, `items`, or
  both. A row is an item when it is not a two-cell row naming a field; empty rows are
  skipped. Missing cells are empty values.
- **FR-002**: Component CSS is scoped by checking, not rewriting: a selector that does not
  start with `.<name>` (followed by the end, a space, `.`, `:`, `[`, `>`, `+`, `~`,
  `__` or `--`) refuses the file (`unsafe_component_css`). `@media`, `@container` and
  `@supports` blocks are allowed and their rules checked the same way.
- **FR-003**: A CSS change rebuilds the site, as a template change does.
- **FR-004**: Part names and values are documented in `README.md`; sites without
  templates render exactly as before.
