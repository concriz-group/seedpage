# Feature Specification: Core Components

**Feature Branch**: `004-core-components`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Core components following docs/design/components.md: atoms (title, button, separator), editorial components (teaser with hero/featured/wide variants, accessible carousel, tabs, breadcrumb, table of contents), list-pages variants with cards and teasers showing page images and descriptions, sorting and limits, one markup naming convention for every component, extension levels 1 (variants) and 2 (derived components declared by a theme), and the Senda sample content rebuilt with photos so the sample site matches the WKND reference."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Editors compose pages from a richer catalog (Priority: P1)

An editor writing a Doc can use components for the patterns every modern site needs:
- a **teaser** that links an image and text to another page, in several arrangements;
- a **title** with a chosen level and style;
- a **button** or a row of buttons;
- a visible **separator**.

Each is written as a small table, as today, and needs no knowledge of HTML.

**Why this priority**: The teaser is the most used component of the reference design (home
hero, featured article, next adventure). Titles and buttons are the atoms everything else is
made of.

**Independent Test**: a Doc with one of each component builds into a page with the expected
structure, and each variant changes only its styling hooks.

**Acceptance Scenarios**:

1. **Given** a `teaser` table with an image, a pretitle, a title, text and a link,
   **When** the page is built, **Then** it renders as one linked unit:
   - the image with its alternative text;
   - the title as a heading;
   - the link as the teaser's action.
2. **Given** `teaser (hero)`, `teaser (featured)` or `teaser (wide)`, **When** the page is
   built, **Then** the same content renders with that variant's styling hook. Unknown
   variants are kept as hooks too, as with every block.
3. **Given** a teaser whose link points to another page and has no image or text of its
   own, **When** the page is built, **Then** the teaser takes the linked page's image,
   title and description.
4. **Given** a `title (2, underline)` table, **When** built, **Then** a level-2 heading with
   the underline hook is produced. A level outside 1–6 falls back to 2, with a warning.
5. **Given** a `button (primary)` or a `buttons` table with several links, **When** built,
   **Then** each link renders as a button. Links that are not links are skipped with a
   warning.
6. **Given** a `separator` table, **When** built, **Then** a visible divider appears inside
   the region. It never starts a new region.

---

### User Story 2 - Accessible carousel and tabs (Priority: P1)

An editor shows several teasers in a rotating hero or groups related content in tabs.
Visitors can operate them with a keyboard and a screen reader. Nothing moves unless the
editor asks for it, and visitors who prefer reduced motion get no animation. Without
scripts, all content stays visible.

**Why this priority**: The reference home opens with a carousel; tabs are a standard
container. Both are where accessibility usually breaks.

**Independent Test**: a carousel of three slides and a tabs block of three panels are
operable by keyboard alone. Their states are announced. With scripts off, all slides and
panels show in order.

**Acceptance Scenarios**:

1. **Given** a `carousel` table whose rows are slides (image, title, text, link), **When**
   built, **Then**:
   - it renders as a labeled region with previous and next buttons and one indicator per
     slide;
   - only one slide shows at a time once scripts run;
   - without scripts, all slides are stacked and visible.
2. **Given** `carousel (autoplay)`, **When** viewed, **Then**:
   - slides advance on a timer;
   - a visible pause control stops them;
   - hovering or focusing the carousel pauses it;
   - visitors who prefer reduced motion get no automatic rotation.
3. **Given** a carousel without the autoplay variant, **When** viewed, **Then** slides change
   only when the visitor acts.
4. **Given** a `tabs` table whose rows are panels (label, content), **When** viewed with
   scripts, **Then**:
   - it behaves as a tab list: arrow keys move between tabs and the selected tab is
     announced;
   - without scripts, every panel shows under its label as a heading.
5. **Given** a carousel or tabs block with a single row, **When** built, **Then** it renders
   without controls and a warning suggests a simpler component.

---

### User Story 3 - Page lists with images, as cards or teasers (Priority: P1)

An editor lists the pages of a folder (articles, trips) as cards with image, title and
description, newest first, limited to a number, without maintaining the list by hand.

**Why this priority**: "Recent articles" and "Where do you want to go?" on the reference
home are exactly this. Today `list-pages` shows titles only.

**Independent Test**: a `list-pages (cards)` over a folder of four pages with images and
descriptions renders four cards. `limit 2` shows two, and sorting by date shows the
newest first.

**Acceptance Scenarios**:

1. **Given** pages whose metadata has `image` and `description`, **When** they are listed
   with `list-pages (cards)`, **Then** each item shows the page image, title and description
   and links to the page.
2. **Given** a listed page without an `image`, **When** listed, **Then** the first image of
   that page is used. A page with no image at all renders as a card without an image.
3. **Given** `list-pages (teasers)`, **When** built, **Then** each page renders as a teaser.
4. **Given** the block's second row sets `sort | date` (by `published`, then the Drive
   modification time) or `sort | title`, and `limit | 4`, **When** built, **Then** the order
   and count follow those settings. The default is the current order, by path, with no
   limit.
5. **Given** a listed page's title, description or image changes, **When** the site is built
   incrementally, **Then** the page that lists it is rebuilt, as listings already are.

---

### User Story 4 - Breadcrumb and table of contents (Priority: P2)

Visitors see where they are in the site, and long pages offer a list of their sections.

**Why this priority**: Both come from data the CMS already has (folders, headings), so they
add navigation at almost no editing cost.

**Independent Test**: on `/magazine/surfing-the-cold-north/`, a `breadcrumb` shows Home ›
Magazine › Surfing the Cold North. A `toc` lists the page's h2 headings, linked to anchors.

**Acceptance Scenarios**:

1. **Given** a `breadcrumb` block on a nested page, **When** built, **Then**:
   - it renders a labeled navigation list from the home page down to the current page;
   - each level uses the title of that folder's index page;
   - the current page is marked as current and not linked.
2. **Given** a folder without an index page, **When** a breadcrumb passes through it,
   **Then** that level shows the folder name as text, without a link.
3. **Given** a `toc` block, **When** built, **Then** it lists the page's level-2 headings (and
   level-3 under them with `toc (deep)`) as links to anchors added to those headings.
4. **Given** two headings with the same text, **When** anchors are generated, **Then** the
   anchors stay unique.

---

### User Story 5 - Every component follows one convention (Priority: P2)

Theme authors style any component through stable, predictable class names. They can rely on
a component's markup not changing without notice.

**Why this priority**: The theme system depends on stable hooks. Today each block names its
classes differently (`hero-media`, `card-body`, `summary`).

**Independent Test**: every component's output uses `name`, `name__element`,
`name--variant`. A test fails if any component emits classes outside its namespace.

**Acceptance Scenarios**:

1. **Given** any component, **When** rendered, **Then** its root has class `name`, its parts
   use `name__part`, and variants appear as `name--variant` (in addition to the plain
   variant class, which remains for compatibility in this release).
2. **Given** the `base` and `senda` themes, **When** the convention changes, **Then** both
   are updated in the same release and the demo and Senda sites render as before.

---

### User Story 6 - Themes declare derived components (Priority: P3)

A theme author offers editors a ready-made component, such as `article-teaser` (a teaser
with the featured variant and a default link text), without writing code. It is declared
by name in the theme manifest.

**Why this priority**: It lets each site speak its own vocabulary on top of the core
catalog. It is level 2 of the extension model, after variants.

**Independent Test**: a theme declaring `article-teaser` extending `teaser` with variants
and defaults: an editor's `article-teaser` table renders as a teaser with those variants,
the defaults filled in, and an extra `article-teaser` hook.

**Acceptance Scenarios**:

1. **Given** a manifest entry `components.article-teaser = { extends: teaser, variants:
   [featured], defaults: { action: "Read more" } }`, **When** an editor uses
   `article-teaser`, **Then**:
   - it renders as a teaser with the featured variant and the `article-teaser` hook;
   - the action text defaults to "Read more" when the editor leaves it empty.
2. **Given** an editor adds variants to a derived component, **When** built, **Then** the
   editor's variants are added to the declared ones.
3. **Given** a derived component that extends an unknown component or another derived
   component, or whose name collides with a core component, **When** the theme loads,
   **Then** the build stops with a clear manifest error.
4. **Given** theme files scoped to a derived component's name, **When** a page uses it,
   **Then** those files load, as for core components.

---

### User Story 7 - The Senda sample site matches its reference with photos (Priority: P3)

The Senda sample content is rebuilt in Drive with photos and the new components. It
reproduces the reference home's sequence:
1. hero carousel;
2. teasers;
3. featured article;
4. recent articles as cards;
5. next-adventure wide teaser;
6. trips as cards.

Its pages also gain breadcrumbs, and the FAQ page uses tabs or an accordion.

**Why this priority**: It is the visible proof of the feature, but it depends on all the
stories above.

**Independent Test**: build the Senda folder and compare the home, an article and the
adventures list with the reference at 375, 900 and 1400px.

**Acceptance Scenarios**:

1. **Given** the rebuilt Senda content, **When** built, **Then** there are no warnings and
   every page has photos where the reference does.
2. **Given** the photos come from a free image service by external reference in the Docs,
   **When** built, **Then** they are downloaded once, converted and served from the site
   like any Doc image.

---

### Edge Cases

- A teaser links to a page that does not exist: it renders with its own content and the
  link becomes a broken-link warning, as with any link.
- A teaser with neither its own content nor a valid link: it renders nothing and warns.
- A carousel slide or tab panel without a label or title: an accessible name is generated
  ("Slide 2 of 3", "Tab 2"), with a warning.
- Two carousels or tabs blocks on one page: ids and controls stay independent.
- `list-pages` with `limit` 0, negative or text: ignored, with a warning.
- `list-pages` over a folder whose pages have no metadata image or description: cards show
  the title only.
- Breadcrumb on the home page: renders nothing, because a single level carries no
  information.
- `toc` on a page without h2 headings: renders nothing, with a warning.
- A derived component used inside a fragment: works as in a page.
- A theme scopes files to a derived component that pages never use: they never load.

## Requirements *(mandatory)*

### Functional Requirements

**Atoms**

- **FR-001**: The CMS MUST provide `title` (level 1–6 as the first variant that is a number,
  default 2; other variants as hooks), `button` (one link) and `buttons` (several links),
  and `separator`.
- **FR-002**: Composite components MUST build their parts from the same atoms, so a title, a
  button or an image look and behave the same everywhere (one rule per atom).

**Teaser**

- **FR-003**: `teaser` MUST accept, in its rows:
  - image;
  - pretitle;
  - title;
  - text;
  - one or more actions (links).

  It renders as one unit linked by its primary action.
- **FR-004**: When a teaser's primary link targets a page of the site, missing image, title or
  text MUST come from that page's metadata (`image`, `title`, `description`) or its first
  image. The linked page becomes a build dependency.
- **FR-005**: `hero`, `featured` and `wide` MUST be recognized teaser variants. The existing
  `hero` block remains for compatibility, documented as superseded by `teaser (hero)`.

**Carousel and tabs**

- **FR-006**: `carousel` MUST render all slides in the markup. Previous/next controls,
  slide indicators and a live announcement of the current slide appear only when scripts
  run. Rotation is manual unless the `autoplay` variant is set.
- **FR-007**: Autoplay MUST have:
  - a visible pause/play control;
  - a pause on hover and focus;
  - no rotation for visitors who prefer reduced motion.
- **FR-008**: `tabs` MUST follow the tabs interaction pattern when scripts run: arrow keys,
  Home/End, the selected state announced, and panels labeled by their tabs. Without
  scripts, each panel MUST show after a heading with its label.
- **FR-009**: Carousel and tabs scripts MUST be CMS component scripts, published and loaded
  like the `nav` script: hashed, with integrity, only on pages that use them.

**Lists**

- **FR-010**: `list-pages` MUST accept the variants:
  - `cards`: image, title, description, link;
  - `teasers`: each page as a teaser.

  It MUST also accept optional settings in its rows:
  - the folder;
  - `sort` (`path`, `title`, `date`);
  - `limit` (a positive integer).
- **FR-011**: Page images for lists and teasers MUST come from the page's `image` metadata,
  else its first image. Images go through the existing image pipeline.

**Navigation aids**

- **FR-012**: `breadcrumb` MUST derive its trail from the page path and the titles of index
  pages, mark the current page, and render nothing on the home page.
- **FR-013**: `toc` MUST list h2 headings (and h3 with `deep`) as links. Headings MUST receive
  unique, stable anchors derived from their text.

**Convention and extension**

- **FR-014**: Every component MUST emit only classes in its namespace: `name`,
  `name__element`, `name--variant`. Plain variant classes remain for one release. A test
  MUST enforce the namespace.
- **FR-015**: The `base` and `senda` themes MUST be updated to the convention in the same
  release, with no visible regression on the demo and Senda sites.
- **FR-016**: A theme manifest MUST be able to declare derived components:
  - each has a name, a core component to extend, fixed variants and default values;
  - it renders as the core component plus its own hook;
  - theme file scopes may name it.
- **FR-017**: Invalid derived components MUST be manifest errors that stop the build:
  - an unknown base;
  - a derived base;
  - a name collision with a core component;
  - an invalid default.

**Cross-cutting**

- **FR-018**: Every visitor-facing text the components produce MUST come from the locale
  catalogs:
  - "Previous", "Next", "Pause", "Play";
  - "Slide {n} of {total}";
  - "Breadcrumb";
  - "On this page".
- **FR-019**: Every new warning MUST have a text in every catalog and point to the Doc to fix.
- **FR-020**: Component behavior MUST NOT depend on the screen width: components adapt to
  their region, as in feature 002. The carousel's controls are the only exception, and only
  if the design requires it.

**Sample content**

- **FR-021**: The Senda Drive folder MUST be rebuilt with photos (by external reference to a
  free image service) and the new components, reproducing the reference home sequence.

### Key Entities

- **Component**: a named block with a contract: table shape, markup, variants, texts,
  behavior, optional script.
- **Atom**: title, button, image, text. These are the parts every composite uses.
- **Teaser content**: image, pretitle, title, text, actions. Any of these may be filled from
  the linked page.
- **Page summary**: title, description, image and date of a page, used by teasers, lists and
  breadcrumbs.
- **Derived component**: name, base component, fixed variants, defaults. Declared by a theme.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor can reproduce each section of the reference home with one component
  table per section. That is six sections, with no layout tricks.
- **SC-002**: Carousel and tabs pass keyboard-only operation:
  - every control is reachable;
  - the current state is announced;
  - with scripts disabled, 100% of their content is visible.
- **SC-003**: Visitors who prefer reduced motion see zero automatic slide changes.
- **SC-004**: Listing a folder as cards requires one table. Adding a page to the folder updates
  every listing that includes it on the next build, with no manual edit.
- **SC-005**: 100% of component output passes the class-namespace test.
- **SC-006**: A theme adds a derived component with one manifest entry and no code.
- **SC-007**: The Senda home, an article and the adventures list match the reference
  structure and imagery at 375, 900 and 1400px, with zero build warnings.

## Assumptions

- The image service for sample photos is Lorem Picsum, whose photos come from Unsplash and are
  free to use. Seeded URLs keep the same photo per URL.
- `published` page metadata uses ISO dates (`2026-10-10`). Pages without it sort by their
  Drive modification time.
- The old `hero` block and the plain variant classes stay for one release, then are removed in
  a later feature with a warning period.
- The component library site and the `language-nav`, `download` and `form` components are out
  of scope (later features in `docs/design/components.md`). So are level 3 decoration and
  level 4 custom renderers beyond what themes already allow.
