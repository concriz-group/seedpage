# Feature Specification: Site Structure in Drive and a Consistent site.config

**Feature Branch**: `008-site-structure`

**Created**: 2026-10-11

**Status**: Draft

**Input**: User description: "Site structure in Drive and a consistent site.config format
(based on `docs/design/site-structure.md`). Split each site folder into `conf/` (site
admins) and `content/` (editors), so Drive sharing separates them and the publishing rights
follow; the old flat layout is still read with a warning. Every `site.config` tab starts with a header row, in one of
two documented shapes; the old headerless shape is still read with a warning that shows the
row to add; provide a generated `site.config` template."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Editors see content, admins see configuration (Priority: P1)

A site admin organizes the site folder in two parts:
- `conf/`: `site.config`, `layouts/`, `templates/`, `components/`;
- `content/`: `pages/`, `fragments/`, `assets/` (and the drafts folder, when used).

The admin shares `content/` with the editors and keeps `conf/` to the admins. Editors then
write pages, fragments and images, but cannot open or change the configuration, the layouts
or the templates. The site builds exactly as it did with the flat layout.

**Why this priority**: today an editor who can edit pages can also edit `site.config` and
the layouts, and break the whole site. Drive sharing is inherited by folder, so the split is
what makes the separation possible without a role system.

**Independent Test**: build the sample site rearranged into `conf/` and `content/`. The
output is identical to the flat layout's.

**Acceptance Scenarios**:

1. **Given** a site folder with `conf/` and `content/`, **When** the site is built, **Then**
   it finds the configuration, layouts, templates and components in `conf/`, the pages,
   fragments and assets in `content/`, and produces the same pages as the flat layout.
2. **Given** a site folder in the old flat layout, **When** the site is built, **Then** it
   builds as today and shows one warning saying how to move to `conf/` and `content/`.
3. **Given** a site in the new layout that still has a content or configuration folder at
   its top level, **When** the site is built, **Then** that folder is ignored and a warning
   names it and says where it belongs.

---

### User Story 2 - Publishing rights follow the content folder (Priority: P1)

The publishing toolbar (feature 006) decides who may Preview or Publish from Drive sharing.
For a site in the new layout, it reads the sharing of `content/`: editing rights there allow
Publish, reading rights allow Preview, and no access shows no publishing actions. An editor
who only has `content/` therefore keeps both actions, and nothing else needs to be shared
with them.

**Why this priority**: without it, editors shared only on `content/` would lose Publish,
or admins would have to share the whole site folder again, undoing Story 1.

**Independent Test**: an account with edit access on `content/` only can Publish; an
account with read access on `content/` only can Preview but not Publish.

**Acceptance Scenarios**:

1. **Given** an editor with edit access to `content/` only, **When** they open a page in
   the toolbar, **Then** Preview and Publish are offered and work.
2. **Given** an account with read access to `content/` only, **When** it forces a publish,
   **Then** the service refuses it and the refusal is recorded in the history.
3. **Given** a site still in the flat layout, **When** rights are checked, **Then** they come
   from the site folder, as today.

---

### User Story 3 - Every site.config tab reads the same way (Priority: P2)

Every tab of `site.config` starts with a header row, in one of two shapes:
- **settings** tabs (`site`, `theme`, `theme-options`, `grid`): header `key | value`, then
  one setting per row;
- **list** tabs (`breakpoints`, `redirects`, `components`, `messages`, `robots`): a header
  naming the columns, then one item per row.

An admin opening any tab can tell what each column means. A tab still in the old headerless
shape keeps working and shows a warning with the exact header row to add.

**Why this priority**: today nothing tells a settings tab from a list tab, and a header row
typed into a settings tab by mistake becomes a setting named `key`. One rule removes the
guesswork for admins and for whoever builds a configuration screen later.

**Independent Test**: build the sample site with headers on every tab, then with the old
headerless `site` tab. Both produce the same pages; the second shows one warning naming the
tab and the row to add.

**Acceptance Scenarios**:

1. **Given** a settings tab starting with `key | value`, **When** it is read, **Then** the
   header is not taken as a setting.
2. **Given** a settings tab without the header, **When** it is read, **Then** every row is
   still a setting and a warning names the tab and shows `key | value` as the row to add.
3. **Given** a list tab whose header lacks a required column, **When** it is read, **Then**
   a configuration warning names the tab and the missing column.
4. **Given** the `robots` tab without its header, **When** it is read, **Then** its lines are
   still used and a warning shows the header to add.

---

### User Story 4 - A ready-made site.config to start from (Priority: P2)

An admin creating a new site starts from a `site.config` template that has every tab, its
header row and one example row per tab, with the example values the sample site uses. The
template is produced from the same tab definitions the build reads, so it never lists a tab
or a column the build does not know.

**Why this priority**: today a new site's configuration is copied from another site or
from the documentation by hand, which is where the headerless and mistyped tabs come from.

**Independent Test**: produce the template, import it into Google Sheets as a new site's
`site.config`, and build: the build shows no configuration warning.

**Acceptance Scenarios**:

1. **Given** the template, **When** it is imported as a site's `site.config`, **Then** the
   site builds with no configuration warning.
2. **Given** a new tab or column is added to the build, **When** the template is produced
   again, **Then** it includes it.

---

### Edge Cases

- **Both `site.config` at the top level and in `conf/`**: the one in `conf/` wins, and a
  warning names the other as ignored.
- **`conf/` present but `content/` missing** (or the opposite): the site is in the new
  layout; the missing half is reported with the existing missing-folder warnings.
- **Folder names in another case or with spaces** (`Conf`, `Content `): matched the same way
  folder names are matched today.
- **A header row with extra columns**: extra columns are ignored for settings tabs and kept
  for list tabs, which may use them in the future.
- **A settings tab whose first real setting is literally named `key`**: treated as the
  header; documented as a reserved word.
- **Drafts**: the drafts folder used for draft builds lives in `content/` in the new layout.
- **Assets referenced as `/assets/...`**: the address of an asset does not change with the
  layout; only where it is stored in Drive does.
- **Links between Docs across the move**: Drive links point at file IDs, which do not change
  when a file is moved, so they keep resolving.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Discovery MUST read a site folder in the new layout: configuration items from
  `conf/` (`site.config`, `layouts/`, `templates/`, `components/`) and content items from
  `content/` (`pages/` or the drafts folder, `fragments/`, `assets/`).
- **FR-002**: A site folder is in the new layout when it has a `conf/` or a `content/`
  folder; otherwise it is in the flat layout, which MUST still build and MUST raise one
  warning explaining the move.
- **FR-003**: In the new layout, configuration or content folders left at the top level
  MUST be ignored with a warning naming each one and where it belongs.
- **FR-004**: The page addresses, asset addresses and build output MUST NOT depend on the
  layout: the same site in either layout produces the same pages.
- **FR-005**: Publishing rights MUST be read from `content/` for a site in the new layout,
  and from the site folder for a site in the flat layout.
- **FR-006**: Every `site.config` tab MUST be defined once, as a settings tab or a list tab,
  with its header (`key | value`, or its column names and which are required). The reader,
  the warnings and the template MUST all use that one definition.
- **FR-007**: A settings tab MUST skip a leading `key | value` header row. Without it, every
  row MUST still be read and a warning MUST name the tab and show the header to add.
- **FR-008**: A list tab missing a required column in its header MUST raise a configuration
  warning naming the tab and the column. The `robots` tab gets a header; without it, its
  lines MUST still be used, with the warning of FR-007.
- **FR-009**: The CMS MUST produce a `site.config` template with every defined tab, its
  header and one example row, in a form Google Sheets imports as a spreadsheet with tabs.
- **FR-010**: Every new warning MUST have its text in every catalog language.
- **FR-011**: The sample site (fake Drive and Senda in Drive) MUST move to the new layout
  and to headers on every tab, and the documentation MUST describe both.

### Key Entities

- **Site folder**: one site in Drive; in the new layout it holds `conf/` and `content/`.
- **Configuration area (`conf/`)**: what admins own: `site.config`, layouts, templates,
  components.
- **Content area (`content/`)**: what editors own: pages, drafts, fragments, assets. Its
  sharing decides publishing rights.
- **Tab definition**: the name, shape (settings or list), header and example of one
  `site.config` tab; the single source for reading, warnings and the template.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The sample site produces byte-for-byte the same pages in the flat layout and in
  the new layout.
- **SC-002**: An editor shared on `content/` only can Preview and Publish, and cannot open
  any file in `conf/`.
- **SC-003**: A site whose `site.config` was made from the template builds with zero
  configuration warnings.
- **SC-004**: Every headerless tab and every flat-layout site produces exactly one warning
  that tells the admin what to change, and no build breaks because of the change.

## Assumptions

- Themes stay in git, as the constitution requires; only `components/` (site component
  definitions in Drive) moves under `conf/`.
- The flat layout and headerless tabs are read for a migration period; removing them is a
  later decision, not part of this feature.
- One site is one Drive folder and one repository. Several sites under one shared root
  folder, with the slug as default base path, are out of scope: site folders can already
  sit side by side in any parent folder, and sites sharing an address set `base_path`
  (feature 007). Recorded in `docs/design/site-structure.md`.
- The builder keeps read-only access; the template is a file the admin imports into Drive,
  not a Sheet the CMS creates.
- Moving Senda's folders in Drive is done by hand (or with the Drive connector) as part of
  validation; the CMS does not move files.
- Admin-only changes (in `conf/`) are published by someone who also has edit access on
  `content/`; admins normally have both.
