# Feature Specification: Component Catalog for Editors

**Feature Branch**: `009-editor-catalog`

**Created**: 2026-10-11

**Status**: Draft

**Input**: User description: "Editors must be able to know which components exist and add
them to a page without reading developer documentation (`docs/design/components.md` §6.1).
Each component describes itself once for editors: purpose, fields, variants and a ready
example. A palette in the publishing toolbar lists the components a site accepts (core,
theme and site-derived) and inserts the example into the Doc. A component library site
shows every component live. The same description later feeds a visual editor and AI page
generation."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every component describes itself for editors (Priority: P1)

Each component the CMS ships declares, in one place:
- a name and a one-line purpose, in every catalog language;
- its fields: what goes in each row or cell, which are required, and their kind (text,
  rich text, image, link, list);
- its variants, each with a short label;
- a ready example: the exact table an editor writes in a Doc, with sample content.

Components derived in a theme or in the `components` tab of `site.config` inherit the
description of the component they extend, with their own name, fixed variants and
defaults.

**Why this priority**: everything else in this feature (palette, library, later the
visual editor and AI) reads this description. Without it, each surface would invent its
own and drift.

**Independent Test**: a test lists every registered component and fails when one has no
description, no example, or an example that does not build without warnings.

**Acceptance Scenarios**:

1. **Given** the registered components, **When** the catalog test runs, **Then** each one
   has a purpose, fields, variants (possibly none) and an example in every language.
2. **Given** a component's example table, **When** it is built as a page, **Then** it
   renders that component and raises no warning.
3. **Given** a derived component `trip-teaser` extending `teaser`, **When** the catalog of
   that site is read, **Then** it lists `trip-teaser` with the teaser's fields, its own
   fixed variants and defaults.

---

### User Story 2 - The editor finds and adds a component from the Doc (Priority: P1)

In a Doc of the site, the publishing toolbar has a "Components" button. It opens a panel
listing the components that site accepts, searchable by name or purpose. Each entry shows
the purpose, the variants and a preview of the table. "Copy" puts the example table on the
clipboard, and the editor pastes it where it belongs in the Doc.

**Why this priority**: today editors copy tables from other pages or from developer docs,
which is where unknown blocks and malformed tables come from.

**Independent Test**: in a Senda Doc, open Components, search "teaser", copy
`trip-teaser`, paste into the Doc and Preview: the page shows the new teaser with no
warning.

**Acceptance Scenarios**:

1. **Given** an editor in a site Doc, **When** they open Components, **Then** they see the
   core components, the theme's derived ones and the site's derived ones, each once.
2. **Given** the panel, **When** the editor types part of a name or purpose, **Then** the
   list narrows to matching components.
3. **Given** a component, **When** the editor presses Copy and pastes into the Doc,
   **Then** the Doc gets a table with the component name and variants in the first cell
   and the example rows below.
4. **Given** a Doc that is not part of any site, **When** it is opened, **Then** no
   Components button shows, as no toolbar shows today.

---

### User Story 3 - A component library anyone can browse (Priority: P2)

A command builds a component library: one page per component with its purpose, every
variant rendered live with the site's theme, the table to write, its fields, and the
generated HTML. It is a static site, publishable like any other, and works as the
editors' guide and as a visual check of a theme.

**Why this priority**: editors and designers need to see components before using them;
the palette shows the table, the library shows the result.

**Independent Test**: build the library with the `senda` theme; every component has a
page, every variant renders, and the pages pass the same link check as a site.

**Acceptance Scenarios**:

1. **Given** the catalog, **When** the library is built with a theme, **Then** each
   component has a page with each variant rendered.
2. **Given** a component without an example, **When** the library is built, **Then** the
   build fails (the catalog test of Story 1 prevents this in practice).

---

### Edge Cases

- **A component with no variants**: the panel shows none and the example has the bare
  name.
- **A theme or site variant not known to the core** (`cards (destaque)`): not listed in
  the panel, but still accepted in Docs as today. Theme-declared variant labels can come
  later, when a theme needs them.
- **A derived component whose base is unknown**: already a configuration warning today;
  it is not listed in the panel.
- **Clipboard blocked** by the browser: the panel shows the table as text to select and
  copy by hand.
- **Language**: purposes, field names and variant labels follow the toolbar language;
  component and variant names in the example stay as written in Docs (they are keywords).
- **Fragments**: `fragment` is listed with its own description (it embeds a fragment Doc).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every registered component MUST have an editor description: purpose, fields
  (name, kind, required, label), variants (name, label) and an example table. Purpose and
  labels MUST be catalog keys present in every locale.
- **FR-002**: A test MUST fail when a registered component lacks a description or an
  example, or when its example does not build without warnings.
- **FR-003**: The catalog of a site MUST combine core components, theme-derived components
  and `site.config` derived components, with derived ones inheriting the description of
  their base.
- **FR-004**: The build service MUST answer a site's catalog to signed-in users who may
  Preview that site, with the same rights check as other requests.
- **FR-005**: The toolbar MUST offer a Components panel in site Docs, with search by name
  and purpose, and a Copy action that puts the example table on the clipboard as a table
  Google Docs pastes as a table.
- **FR-006**: When the clipboard is unavailable, the panel MUST show the example so it can
  be copied by hand.
- **FR-007**: A command MUST build a static component library from the catalog, rendered
  with a chosen theme, one page per component with every variant.
- **FR-008**: The toolbar's new texts MUST exist in every catalog language.

### Key Entities

- **Component description**: purpose, fields, variants and example of one component; the
  single source for the panel, the library and later tools.
- **Field**: one part of a component table: name, kind (text, rich text, image, link,
  list, option), required or not, editor label.
- **Variant**: a modifier word in the first cell, with an editor label.
- **Site catalog**: the descriptions a given site accepts, core plus derived.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of registered components have a description and an example that builds
  without warnings.
- **SC-002**: An editor adds a new component to a Doc, from opening the panel to a
  successful Preview, in under one minute and without leaving the Doc.
- **SC-003**: The Senda library shows every component and variant with zero failed
  requests.

## Assumptions

- **Copy and paste, not direct insertion**: inserting into the Doc through the Docs API
  would add a write scope to the editor's sign-in, which needs Google's verification for a
  public app. Pasting a copied table needs no new scope; direct insertion can come with
  the visual editor.
- Field descriptions document the tables components already read; this feature does not
  change any component's table format or validation.
- The panel works in Docs only; Sheets (layouts, `site.config`) are out of scope.
- The library is built locally or in CI and published like a site; hosting it is not part
  of this feature.
- The panel lists the variants the core components declare; theme-only variants are not
  listed in this feature.
