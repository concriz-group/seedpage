# Feature Specification: Responsive Layouts (Configurable Grid and Breakpoints)

**Feature Branch**: `002-responsive-layouts`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Responsive layouts: configurable grid and breakpoints. Each site controls its grid and breakpoints through data, with defaults, inheritance and extension. Grid presets ship with the CMS as data files (default, bootstrap-5, tailwind-4) and may extend each other. A site chooses and overrides them in site.config (`grid` and `breakpoints` tabs), or extends a shared grid Sheet in Drive. Any CSS length unit is accepted and validated. Layout sheets declare per-breakpoint widths mobile-first (`width-<breakpoint>`), with optional per-breakpoint order and hiding; the old `width` column keeps working. The page grid supports any column count. Blocks adapt to the space of their region, not the screen. A built-in single-column layout serves sites with no layouts. Out of scope: adopting a CSS framework's stylesheet or classes, device detection or per-device HTML."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A site defines its own breakpoints and grid (Priority: P1)

A site owner decides at which screen widths the site changes its arrangement, how many
grid columns it has, how wide the content container gets and how much space separates
columns, all from the site configuration in Drive. They can start from a ready-made
preset (the CMS default, or values matching a well-known framework) and change only what
they need, or add breakpoints of their own.

**Why this priority**: Today these values are fixed in the CMS and no site can change
them. Everything else in this feature (per-breakpoint layouts, adaptive blocks) is
expressed in terms of these breakpoints, so they come first.

**Independent Test**: Build the demo site with no grid configuration, then with
`extends = bootstrap-5`, then with one breakpoint overridden and one added; the published
stylesheet switches arrangement exactly at the resolved widths in each case.

**Acceptance Scenarios**:

1. **Given** a site with no `grid` or `breakpoints` tabs, **When** it is built, **Then**
   the default preset applies and existing pages keep the arrangement they have today.
2. **Given** a site whose `grid` tab says `extends = bootstrap-5`, **When** it is built,
   **Then** the breakpoints, column count, container widths and gutters are those of that
   preset.
3. **Given** that site also has a `breakpoints` row `md | 800px` and a new row
   `xxl | 1600px | 1520px`, **When** it is built, **Then** `md` starts at 800px, a new
   `xxl` breakpoint exists, and every other value still comes from the preset.
4. **Given** a breakpoint cell left empty, **When** the grid is resolved, **Then** that
   value is inherited from the preset instead of being cleared.
5. **Given** values written as `768px`, `48rem` or `3em`, **When** the site is built,
   **Then** all are accepted as written.
6. **Given** a value such as `wide` or `-10px`, **When** the site is built, **Then** that
   value is ignored, the inherited value is kept, and a warning names the tab, the row and
   the value.

---

### User Story 2 - Layouts arrange regions differently per breakpoint (Priority: P1)

Whoever maintains a layout Sheet states, for each region, how many grid columns it spans at
each breakpoint, starting from the smallest screen. For example, the main content takes the
full width on phones, 8 of 12 columns on tablets and 9 of 12 on wide screens, while the
sidebar does the opposite. They can also change the visual order of a region, or hide it,
from a given breakpoint up.

**Why this priority**: This is the visible result of the feature for visitors: pages that
fit every screen in the way the site intends, instead of a single fixed switch between
"stacked" and "two columns".

**Independent Test**: Build a page whose layout declares `width-sm`, `width-md` and
`width-lg` for three regions; at each breakpoint the regions occupy the declared number of
columns, and a region marked hidden at one breakpoint is not visible there.

**Acceptance Scenarios**:

1. **Given** a layout with `main` at `12 / 8 / 9` and `sidebar` at `12 / 4 / 3` for
   `sm / md / lg`, **When** the page is viewed at each breakpoint, **Then** the regions
   span those column counts.
2. **Given** a region whose `width-md` cell is empty, **When** the page is viewed at `md`,
   **Then** it keeps the width declared for the next smaller breakpoint.
3. **Given** an existing layout that only has the old `width` column (`8/12`, `4/12`,
   `full`), **When** the site is built, **Then** it renders as it does today, with no
   change required from the editor.
4. **Given** a layout with three or more side-by-side regions, **When** the page is viewed
   on a wide screen, **Then** all of them sit side by side as declared (not limited to two).
5. **Given** a region with `order-sm = 1` placed after the main content on larger screens,
   **When** the page is viewed on a small screen, **Then** that region appears first.
6. **Given** a region whose width at `sm` is `hidden`, **When** the page is viewed on a small
   screen, **Then** the region is not visible, and it is visible from the next breakpoint
   that declares a width.
7. **Given** a layout column named after a breakpoint the site does not have (for example
   `width-xxxl`), **When** the site is built, **Then** that column is ignored and a warning
   names the layout and the unknown breakpoint; the page is still published.
8. **Given** a width larger than the grid's column count, or not a number, **When** the site
   is built, **Then** the width falls back to the inherited value and a warning is produced.

---

### User Story 3 - Blocks adapt to the space they are placed in (Priority: P2)

An editor places the same block (for example `cards` or `hero`) in the wide main region of
one page and in a narrow sidebar of another. In each place the block arranges itself
according to the room it actually has, not the width of the whole screen.

**Why this priority**: With layouts that change per breakpoint, the screen width no longer
tells how much room a block has. Without this, a block in a narrow sidebar on a wide screen
would try to lay out as if it had the whole screen.

**Independent Test**: Render the same `cards (3-colunas)` block in a full-width region and in
a 3-of-12 sidebar on the same wide screen; it shows several cards per row in the first and
one per row in the second.

**Acceptance Scenarios**:

1. **Given** a `hero` block in a narrow region on a wide screen, **When** the page is
   viewed, **Then** the hero stacks its image and text as it would on a small screen.
2. **Given** the same block in a wide region, **When** the page is viewed, **Then** it uses
   its wide arrangement.
3. **Given** any page, **When** its stylesheet is inspected, **Then** no block's
   arrangement depends on a hard-coded screen width.

---

### User Story 4 - Several sites share one company grid (Priority: P3)

An organization keeps one grid definition in a shared Drive Sheet. Each of its sites points
its `extends` to that Sheet, optionally overriding a few values. When the shared grid
changes, every site using it picks up the change on its next build.

**Why this priority**: It extends the inheritance model to multi-site use, which the CMS
already supports for templates and fragments, but a single site does not need it.

**Independent Test**: Two demo sites extend the same grid Sheet; changing a breakpoint in
that Sheet changes the published stylesheet of both on their next build, and a value
overridden locally in one site stays overridden.

**Acceptance Scenarios**:

1. **Given** a site whose `extends` is a Drive link to a grid Sheet, **When** it is built,
   **Then** the grid resolves from that Sheet (and whatever that Sheet extends), then the
   site's own overrides.
2. **Given** the shared Sheet is changed, **When** a dependent site is next built
   incrementally, **Then** the change is detected and all its pages are rebuilt.
3. **Given** the linked Sheet cannot be read (deleted, not shared), **When** the site is
   built, **Then** a warning explains it, the default preset is used, and the build
   completes.

---

### User Story 5 - Simple sites need no layout or template files (Priority: P3)

Someone starting a personal blog creates only `site.config` and some pages. They get a
sensible single-column responsive page without creating any layout or template.

**Why this priority**: It lowers the entry cost for the single-owner core use case, but
existing sites already have layouts, so it is not blocking.

**Independent Test**: Build a site that has only `site.config` and `/pages/`; pages are
published with a single-column arrangement and no warning about a missing layout.

**Acceptance Scenarios**:

1. **Given** a site with no `/layouts/` folder, **When** it is built, **Then** every page
   uses the built-in single-column layout and no layout warning is produced.
2. **Given** a template that names no layout and a site with no `default_layout`, **When**
   a page uses that template, **Then** the built-in single-column layout is used.
3. **Given** a site that has its own layout named `single-column`, **When** it is built,
   **Then** the site's layout wins over the built-in one.
4. **Given** a template that declares its layout, **When** pages using it are built,
   **Then** the layout is read from the template's own settings table only, and a layout
   given anywhere else in a template is ignored with a warning.

---

### Edge Cases

- A preset or shared Sheet extends another that extends it back (a cycle): the cycle is
  cut at the repeated entry, a warning names the chain, and the build continues.
- `extends` names a preset that does not exist: warning, default preset used.
- Two breakpoints with the same name in the `breakpoints` tab: the last row wins and a
  warning is produced.
- Breakpoints written in different units (`768px` and `64rem`): they are still ordered
  correctly from smallest to largest.
- Two breakpoints that resolve to the same minimum width: both kept in declaration order,
  with a warning that one of them never applies on its own.
- The first breakpoint does not start at zero: widths declared for it also apply below it
  (mobile-first: the smallest declared breakpoint covers the smallest screens).
- Column count set to `0`, a negative number, text, or an unreasonably large number: the
  value is ignored with a warning and the inherited count is kept.
- Every region of a layout is hidden at some breakpoint: the page still renders its main
  content, the `main` region cannot be hidden, and a warning is produced if a layout tries.
- A region changes visual order: the reading order for assistive technology and keyboard
  navigation remains the order of the page; editors are told this in the documentation.
- The grid configuration or a layout changes: all pages are rebuilt, as with any other
  change to `site.config` or a layout today.
- Hidden regions are still present in the published page, so hiding is not a way to keep
  content private; the documentation says so.

## Requirements *(mandatory)*

### Functional Requirements

**Grid presets**

- **FR-001**: The CMS MUST ship grid presets as data files, at least `default`,
  `bootstrap-5` and `tailwind-4`; adding a preset MUST require only adding a file.
- **FR-002**: A grid definition MUST describe an ordered list of named breakpoints (minimum
  width, optional container maximum width, optional gutter), a column count, and a default
  gutter.
- **FR-003**: A grid definition MAY extend another grid definition; resolution MUST apply
  the extended definition first and the extending one on top, recursively, with cycle
  detection.
- **FR-004**: The `default` preset MUST reproduce today's published arrangement for
  existing sites, so a site with no grid configuration renders as before.

**Site configuration**

- **FR-005**: A site MUST be able to choose a preset or a shared grid Sheet through
  `extends` in a `grid` tab of `site.config`, and override `columns` and `gutter` there.
- **FR-006**: A site MUST be able to override or add breakpoints through an optional
  `breakpoints` tab with columns `name`, `min-width`, `container`, `gutter`; a row whose
  name exists overrides only its non-empty cells, a row with a new name adds a breakpoint.
- **FR-007**: Resolution order MUST be: built-in default → extended definitions → site
  configuration → layout. An empty cell at any level MUST inherit rather than clear.
- **FR-008**: `extends` MUST accept either a shipped preset name or a Drive link to a Sheet
  with the same `grid` and `breakpoints` tabs; a linked Sheet becomes a build dependency of
  the site.

**Values and validation**

- **FR-009**: Length values MUST accept `px`, `rem`, `em` and the CSS absolute units (`pt`,
  `pc`, `in`, `cm`, `mm`, `Q`), and `0` without a unit; any other value (including `%`,
  viewport and character units) MUST be ignored with a warning, keeping the inherited
  value.
- **FR-010**: Breakpoints MUST be ordered by their minimum width regardless of the units
  used to write them.
- **FR-011**: Breakpoint widths MUST be written into the published stylesheet at build time.

**Layouts**

- **FR-012**: Layout Sheets MUST accept `width-<breakpoint>` columns whose values are a
  number of grid columns, `full`, or `hidden`; resolution is mobile-first: an empty cell
  inherits the value of the next smaller breakpoint.
- **FR-013**: The existing `width` column (`8/12`, `4/12`, `full`) MUST remain accepted and
  produce the same result as today.
- **FR-014**: Layout Sheets MUST accept optional `order-<breakpoint>` columns that change
  the visual order of regions from that breakpoint up.
- **FR-015**: The page grid MUST support any number of side-by-side regions up to the
  resolved column count.
- **FR-016**: The `main` region MUST NOT be hideable; an attempt is ignored with a warning.
- **FR-017**: A layout column referring to an unknown breakpoint, or a width that is not a
  valid column count for the grid, MUST be ignored with a warning naming the layout,
  region and value.

**Blocks**

- **FR-018**: Each region MUST act as the reference size for the blocks inside it, and
  block arrangements MUST respond to the size of their region rather than the screen.
- **FR-019**: No block stylesheet MAY depend on a fixed screen width after this feature.

**Defaults and templates**

- **FR-020**: The CMS MUST provide a built-in `single-column` layout used when a page's
  template names no layout and the site has no `default_layout`, or when the site has no
  layouts folder; a site layout with the same name MUST take precedence.
- **FR-021**: A template's layout MUST be read only from its `template-metadata` table; a
  `layout` key in a template's `metadata` table MUST be ignored with a warning.

**Robustness and language**

- **FR-022**: No grid or layout problem MAY stop a build; every one MUST produce a warning
  with a link to the Sheet or Doc to fix, in the editor language, like existing warnings.
- **FR-023**: Every new warning MUST have a text in every shipped locale catalog.
- **FR-024**: Changes to the grid configuration, a shared grid Sheet or a layout MUST
  trigger a full rebuild in incremental builds.
- **FR-025**: The published output MUST remain one static, responsive HTML page per URL,
  with no device detection.

**Documentation**

- **FR-026**: The design documentation MUST describe the grid model, the presets, the
  resolution order, and a future "grid adapter" extension for adopting a CSS framework's
  stylesheet and class names, marked as not implemented.

### Key Entities

- **Grid definition**: a named, possibly inherited description of a site's grid: column
  count, default gutter, ordered breakpoints, and what it extends. Comes from a shipped
  preset, a shared Sheet, or the site configuration.
- **Breakpoint**: a named minimum screen width (`sm`, `md`, `lg`…) with an optional
  container maximum width and gutter. Names are free; layouts refer to them by name.
- **Grid preset**: a grid definition shipped with the CMS as a data file.
- **Layout**: an existing Sheet listing regions, now with a width, and optionally an order,
  for each breakpoint.
- **Region placement**: the resolved width, order and visibility of one region at one
  breakpoint, after inheritance.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of existing demo pages publish with the same arrangement as before the
  feature, with no change to their Drive files.
- **SC-002**: A site owner can switch a site to a different preset by changing one cell, and
  override a single breakpoint by adding one row.
- **SC-003**: Adding a new shipped preset requires adding exactly one data file and no other
  change.
- **SC-004**: 100% of invalid grid or layout values in the test fixtures produce a warning
  naming where to fix them, and 0 of them stop the build.
- **SC-005**: The same block shown in a 3-of-12 region and in a full-width region of the same
  page shows a different arrangement in each, at the same screen width.
- **SC-006**: A site made of only `site.config` and pages publishes successfully with zero
  layout warnings.
- **SC-007**: The published stylesheet of a site that uses only some blocks grows by no more
  than the rules needed for its declared breakpoints and regions (no unused framework CSS).

## Assumptions

- Mixed units are ordered by treating `rem` and `em` as 16px each, the browser default;
  this is used only for ordering and validation, and the published stylesheet keeps the
  units as written.
- Preset values for `bootstrap-5` and `tailwind-4` mirror those frameworks' documented
  default breakpoints, container widths and gutters at the time of implementation; only the
  values are adopted, not their stylesheets.
- Breakpoint names are free text normalized like other identifiers (lowercase, no spaces);
  layouts must use the same names.
- Container width without a value at a breakpoint means "inherit from the smaller
  breakpoint", and at the smallest breakpoint means full width.
- A reasonable upper bound for the column count (for example 24) applies to catch typos.
- Visual reordering does not change reading order; this follows accessibility guidance and
  is documented rather than enforced.
- This branch builds on the i18n feature (`001-i18n-interface-strings`) for warning texts
  and config keywords.
- Out of scope: loading a CSS framework's stylesheet or emitting its class names, per-device
  HTML or device detection, per-page grid overrides, and visual tools for editing layouts.
