# Feature Specification: Site Chrome and Themes

**Feature Branch**: `003-site-chrome-themes`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Site chrome and themes. (1) A site declares its header and footer once (fragments referenced from site.config) and they appear on every page; templates may override or disable them; a `nav` block turns a list of links into accessible site navigation with a mobile toggle; a logo from site.config links home. (2) Themes per docs/design/themes.md steps 1-3: versioned theme folders in git with a manifest of styles, scripts and fonts, selected in site.config, with token overrides and theme options from Drive, scoped loading (global, template, block, opt-in), explicit cascade-layer order, hashed self-hosted files with integrity, fail-fast manifest validation, and a `base` theme equal to today's look. (3) A first real theme `senda` replicating the WKND design for the sample site. Out of scope: teaser and carousel blocks, language selector, consent, external theme URLs, CSS from Drive."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Header and footer on every page (Priority: P1)

A site owner creates a header Doc (logo area, navigation) and a footer Doc (navigation, social
links, copyright) once, points the site configuration at them, and every page of the site shows
the same header and footer. Changing the header Doc changes it on every page at the next build.

**Why this priority**: Without a shared header and footer, a site is a set of loose pages: there is
no way to navigate between them. It is the first thing visitors miss.

**Independent Test**: Build a site whose configuration names a header and a footer fragment; every
generated page contains both, before and after the page content; editing only the header fragment
and building again regenerates every page.

**Acceptance Scenarios**:

1. **Given** a site configuration naming a header and a footer fragment, **When** the site is
   built, **Then** every page shows that header above its content and that footer below it.
2. **Given** the header fragment contains links to other Docs of the site, **When** it is built,
   **Then** those links point to the site's own page addresses, as in any other content.
3. **Given** only the header fragment changed since the last build, **When** the site is built
   incrementally, **Then** every page is rebuilt.
4. **Given** a template that declares `header` as `none`, **When** a page using it is built,
   **Then** that page has no header, and other pages keep theirs.
5. **Given** a template that names a different footer fragment, **When** its pages are built,
   **Then** they show that footer instead of the site's.
6. **Given** the configuration names a header fragment that does not exist, **When** the site is
   built, **Then** pages are published without a header and a warning explains how to fix it.
7. **Given** the configuration names a logo image, **When** the site is built, **Then** the header
   shows the logo as a link to the home page, with the site name as its text alternative.

---

### User Story 2 - Accessible site navigation (Priority: P1)

An editor writes the site menu as a simple list of links in a Doc, optionally with one level of
sub-items. Visitors get a real navigation menu: identified as navigation by assistive technology,
showing which page they are on, and collapsing behind a menu button on small screens.

**Why this priority**: The header is only useful with a working menu, and the menu must work on
phones, where most visits happen.

**Independent Test**: Build a page whose header holds a `nav` block with four links, one of them to
the page itself; the menu is a navigation landmark, the current page is marked, and on a narrow
screen a button shows and hides the menu.

**Acceptance Scenarios**:

1. **Given** a `nav` block with a list of links, **When** a page is built, **Then** the menu is a
   navigation landmark with an accessible label and the links in the same order.
2. **Given** the page being built is one of the menu's targets, **When** it is built, **Then** that
   link is marked as the current page for assistive technology and for styling.
3. **Given** a list item with nested links, **When** the page is built, **Then** the nested links
   become a submenu of that item; deeper nesting is flattened into that one level, with a
   warning.
4. **Given** a screen narrower than the collapse breakpoint, **When** the page is viewed with
   scripts enabled, **Then** the menu is hidden behind a button that announces whether it is
   expanded, and pressing it shows or hides the menu; Escape closes it.
5. **Given** scripts are disabled or fail, **When** the page is viewed on any screen, **Then** the
   menu is fully visible and usable.
6. **Given** the site grid defines breakpoints, **When** the collapse breakpoint is not set, **Then**
   the menu collapses below the grid breakpoint used for the widest layout change (the first
   breakpoint where any layout places regions side by side); a theme or the configuration can
   name another breakpoint.

---

### User Story 3 - A theme changes the whole look without touching content (Priority: P1)

A site owner picks an installed theme in the site configuration. The site takes the theme's fonts,
colors, spacing, header and footer styles, and block styles. The owner still adjusts colors and
other tokens from Drive, and picks among the variations the theme offers (for example a compact or
wide header), without editing code.

**Why this priority**: The look of a site is what makes it the owner's. Today only a few tokens can
be changed; a real design such as the sample site's cannot be expressed.

**Independent Test**: Build the same content with the `base` theme and with another theme; the
content and addresses are identical, the published pages load the other theme's styles, fonts and
scripts, and a token set in the site configuration still wins over the theme's default.

**Acceptance Scenarios**:

1. **Given** a site with no theme configured, **When** it is built, **Then** it uses the `base`
   theme and looks as it does today.
2. **Given** a site that selects an installed theme, **When** it is built, **Then** its pages load
   that theme's styles, scripts and fonts.
3. **Given** a token value in the site configuration, **When** the site is built with a theme that
   also defines it, **Then** the site configuration's value is the one in effect.
4. **Given** a theme that declares an option with allowed values, **When** the site configuration
   sets that option to an allowed value, **Then** pages reflect it; an unknown option or value is
   ignored with a warning.
5. **Given** a theme that extends another theme, **When** it is used, **Then** the parent's styles,
   scripts, fonts, tokens and options apply first and the child's on top; an entry with the same
   identifier in the child replaces the parent's.
6. **Given** a site that selects a theme that is not installed, **When** it is built, **Then** the
   build stops with a clear message naming the theme and the installed ones.

---

### User Story 4 - Pages load only what they use, in a predictable order (Priority: P2)

A theme author declares which styles and scripts are global, which belong to a template, which
belong to a block, and which are optional. Each page loads only what applies to it. Styles from the
CMS, the theme and the site always apply in the same order, so a theme can restyle anything without
fighting the CMS's rules, and the site configuration has the last word on tokens.

**Why this priority**: Loading everything on every page makes sites slow; an unpredictable order
makes themes fragile. Both matter as soon as a theme grows past one file.

**Independent Test**: A theme declares one global, one template-scoped, one block-scoped and one
optional style; a page using none of the template, block or option loads only the global one; a
page using all of them loads all four, in declaration order within each layer.

**Acceptance Scenarios**:

1. **Given** a style declared for the `article` template, **When** a page with another template is
   built, **Then** that style is not loaded on it.
2. **Given** a style or script declared for a block, **When** a page uses that block (directly or
   inside a fragment), **Then** it is loaded on that page only.
3. **Given** an optional script, **When** a page or its template names it in its metadata,
   **Then** that page loads it; an unknown name is ignored with a warning.
4. **Given** styles from the CMS, the theme and the site, **When** a page is rendered, **Then** the
   order of precedence is always: CMS base, CMS grid, CMS blocks, theme base, theme templates, theme
   blocks, site tokens, regardless of file order.
5. **Given** a script without a loading mode, **When** a page is rendered, **Then** it does not block
   rendering and runs in declaration order.

---

### User Story 5 - Theme files are safe and cache well (Priority: P2)

Theme code comes from a reviewed code repository, never from Drive. Published theme files have
names derived from their content, so browsers cache them for a long time and a change always
reaches visitors, and pages verify the files they load.

**Why this priority**: Themes add code to every page; it must not open a way for anyone with Drive
access to inject scripts, and it must not slow down repeat visits.

**Independent Test**: Build twice with an unchanged theme: theme file names are identical; change
one byte of one theme file: only that file's name changes; every page reference to a theme file
carries an integrity value that matches the file.

**Acceptance Scenarios**:

1. **Given** a theme file, **When** the site is built, **Then** it is published under the theme's
   asset path with a name that changes only when its content changes.
2. **Given** a page that loads theme files, **When** it is rendered, **Then** each reference carries
   an integrity value matching the published file.
3. **Given** a theme manifest that lists a missing file, repeats an identifier, or scopes an entry to
   a block the CMS does not know, **When** the site is built, **Then** the build stops
   with a message naming the theme, the entry and the problem.
4. **Given** a theme manifest that references a file outside the theme's own folder or an external
   address, **When** the site is built, **Then** the build stops with a clear message.
5. **Given** any Drive content, **When** the site is built, **Then** no style or script text from
   Drive reaches the published pages; Drive only selects a theme, options and token values.

---

### User Story 6 - The Senda sample site looks like its reference design (Priority: P3)

The sample site "Senda" uses a `senda` theme that reproduces the reference design (WKND): its
typography, colors, header with utility bar, logo and uppercase menu that stays at the top while
scrolling, dark footer with menu and social links, yellow buttons, section titles with a short
yellow underline, and the existing blocks restyled to match.

**Why this priority**: It proves the theme system on a real design and makes the sample site
presentable, but it depends on the previous stories.

**Independent Test**: Build the Senda content with the `senda` theme and compare, at phone, tablet
and desktop widths, the header, footer, buttons, titles and existing blocks with the reference
design measurements recorded in `docs/design/sample-site.md`.

**Acceptance Scenarios**:

1. **Given** the Senda site with the `senda` theme, **When** a page is viewed on a desktop, **Then**
   the header shows the utility bar, the logo, the uppercase menu, and stays visible with a shadow
   while scrolling.
2. **Given** the same page on a screen narrower than 1025px, **When** it is viewed, **Then** the
   menu collapses behind the menu button.
3. **Given** any Senda page, **When** it is viewed, **Then** body text, headings, buttons, footer and
   section titles match the recorded fonts, sizes, colors and underline.
4. **Given** the Senda pages, **When** their fonts load, **Then** they come from the site itself, not
   from a third-party host.

---

### Edge Cases

- The header or footer fragment links back to a page that uses it (a cycle through fragments):
  handled like any fragment cycle, with a warning, without breaking the build.
- The header fragment itself contains a fragment block: resolved within the existing depth limit.
- A page explicitly places a `header` or `footer` region in its own Doc: the page's region wins
  over the site's, as regions already work with templates.
- The logo is not an image (a Doc link, a broken link): the site name is shown as the home link,
  with a warning.
- The `nav` block contains text that is not a link, or an empty item: ignored, with a warning.
- Two menu items point to the current page: both are marked as current.
- A theme option is set to a value with spaces or capitals: normalized like other identifiers
  before matching the allowed values.
- A theme declares no styles at all: valid; the page uses the CMS styles and site tokens.
- Two themes extend each other: the build stops with a message naming the cycle.
- The `base` theme is selected explicitly: identical to selecting nothing.
- Theme file names collide after hashing (same content in two files): published once, both
  references point to it.
- A page names an optional entry that belongs to a different scope (for example a block-scoped
  style): treated as unknown for that page, with a warning.

## Requirements *(mandatory)*

### Functional Requirements

**Site chrome**

- **FR-001**: The site configuration MUST accept `header` and `footer`, each naming a fragment by
  Drive link or by fragment name.
- **FR-002**: Every page MUST render the configured header before and the configured footer after
  its content, outside the page grid, with their contents resolved like any fragment (links,
  nested fragments, images).
- **FR-003**: Header and footer fragments MUST be build dependencies of every page that shows
  them; a change to either MUST rebuild those pages in an incremental build.
- **FR-004**: A template MUST be able to name another header or footer, or `none` to omit it; a
  page's own `header` or `footer` region MUST take precedence over both.
- **FR-005**: A missing or unreadable header or footer fragment MUST NOT stop the build; pages are
  published without it and a warning is reported once per site.
- **FR-006**: The site configuration MUST accept `logo`, an image in the site's assets or a link to
  one; the header MUST render it as a link to the home page with the site name as its text
  alternative, or the site name as text when no valid logo exists.

**Navigation block**

- **FR-007**: A `nav` block MUST turn a list of links into a navigation landmark with an accessible
  label taken from the translator, preserving order, with at most one level of nested items.
- **FR-008**: Links to the page being built MUST be marked as the current page.
- **FR-009**: On screens narrower than the collapse breakpoint, the menu MUST be operable through a
  button that exposes its expanded state, toggles the menu, and closes it with Escape; without
  scripts the menu MUST remain visible and usable on every screen size.
- **FR-010**: The collapse breakpoint MUST default to the first grid breakpoint where any layout of
  the site places regions side by side, and MUST be overridable by the theme or the configuration
  by breakpoint name.
- **FR-011**: Non-link items, empty items and nesting deeper than one level MUST produce warnings,
  never a broken menu.
- **FR-011a**: The `nav` block MUST follow the component conventions of
  `docs/design/components.md` (contract, namespaced class names, translator texts, no-script
  behavior), as the first component built to them.

**Themes**

- **FR-012**: Themes MUST be folders in the code repository with a manifest describing styles,
  scripts, fonts, default tokens, options and an optional parent theme; theme code MUST NOT be read
  from Drive.
- **FR-013**: The site configuration MUST select a theme by name; without one, the `base` theme
  MUST apply and reproduce the current look.
- **FR-014**: An unknown theme name, a manifest that is invalid, references missing files, files
  outside the theme folder or external addresses, repeats an identifier, scopes an entry to an
  unknown block, or forms an inheritance cycle MUST stop the build with a message
  naming the theme and the problem.
- **FR-015**: Token values in the site configuration MUST override the theme's defaults, which
  override the CMS defaults.
- **FR-016**: Theme options MUST be declared in the manifest with their allowed values and set in a
  `theme-options` tab of the site configuration; valid values MUST reach the page as styling hooks;
  unknown options or values MUST be ignored with a warning.
- **FR-017**: Each style and script entry MUST have a scope: global, a list of templates, a list of
  blocks, or optional; a page MUST load global entries, entries for its template, entries for the
  blocks it uses (including inside fragments and the header and footer), and optional entries named
  in its own or its template's metadata.
- **FR-018**: Unknown optional entry names in page or template metadata MUST be ignored with a
  warning.
- **FR-019**: Style precedence MUST be fixed as CMS base, CMS grid, CMS blocks, theme base, theme
  templates, theme blocks, site tokens, independent of the order files are loaded; within one layer,
  manifest order applies, parent theme first.
- **FR-020**: Scripts MUST NOT block page rendering by default and MUST run in declaration order;
  an entry may ask to run as soon as it loads instead, or to be placed at the end of the body.
- **FR-021**: Fonts and styles marked for preloading MUST be announced early in the page.
- **FR-022**: A theme that extends another MUST inherit its tokens, options, styles, scripts and
  fonts; an entry with the same identifier in the child MUST replace the parent's entry.
- **FR-023**: Theme files MUST be published under the theme's asset path with content-derived names
  and referenced with integrity values; unchanged files MUST keep their names across builds; files
  with identical content MUST be published once.
- **FR-024**: Theme files MUST be served from the site itself; no external address is accepted in
  this feature.

**Senda theme**

- **FR-025**: The CMS MUST ship a `senda` theme reproducing the reference design tokens, fonts,
  header, footer, buttons, section titles and the existing blocks' look recorded in
  `docs/design/sample-site.md`, with self-hosted fonts under an open font license.

**Cross-cutting**

- **FR-026**: Every new warning MUST have a text in every shipped locale catalog and a link to the
  Doc or Sheet to fix when there is one.
- **FR-027**: Existing sites with no header, footer, logo or theme configured MUST publish the same
  pages as before, apart from the stylesheet being split into layers.

### Key Entities

- **Site chrome**: the header and footer fragments, the logo and the site name, resolved for each
  page from the site configuration and its template.
- **Navigation**: an ordered list of links with at most one level of sub-items, the current page,
  and a collapse breakpoint.
- **Theme**: a named, versioned package with a manifest, files, default tokens, options and an
  optional parent.
- **Manifest entry**: a style, script or font with an identifier, a source file, a scope and loading
  hints.
- **Theme selection**: the theme name, option values and token overrides a site sets in Drive.
- **Published theme file**: a theme file under a content-derived name with its integrity value.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Configuring a header and a footer takes two cells in the site configuration, and 100%
  of the site's pages then show them.
- **SC-002**: After editing only the header, one incremental build updates every page; no manual
  full rebuild is needed.
- **SC-003**: The navigation passes keyboard-only and screen-reader checks: landmark present, current
  page announced, menu button state announced, Escape closes it; it remains usable with scripts
  disabled.
- **SC-004**: Switching a site from one theme to another changes one cell and no content Doc.
- **SC-005**: A page that uses no template-, block- or option-scoped entry loads only the global
  theme files; no page loads a theme file it does not use.
- **SC-006**: Rebuilding with an unchanged theme keeps 100% of theme file names; changing one file
  changes exactly one name.
- **SC-007**: 100% of theme file references in published pages carry a matching integrity value, and
  no published page references a style or script host other than the site itself.
- **SC-008**: Existing sites without the new settings publish pages whose visible arrangement is
  unchanged.
- **SC-009**: The Senda home, an article and the FAQ page match the recorded reference measurements
  (fonts, sizes, colors, header and footer arrangement, collapse below 1025px) at 375px, 900px and
  1400px.

## Assumptions

- Themes ship inside the CMS repository for now (`themes/base`, `themes/senda`); themes from another
  repository or package come later with environments (`docs/design/environments.md`).
- The Senda fonts are taken from their open-licensed sources and committed with their license
  files.
- The menu label text ("Main navigation", "Menu") comes from the locale catalogs, like other visitor
  texts, and can be overridden in the `messages` tab.
- The utility bar's sign-in and language selector are out of scope; the bar can hold links or text
  from the header fragment.
- Social links in the footer are ordinary links with accessible names; icons come from the theme.
- Cascade layers are supported by every evergreen browser; without them styles still apply, with
  ordinary source-order precedence.
- Out of scope: teaser and carousel blocks, list-pages cards, the language selector, consent and
  consent-gated scripts, external theme URLs with integrity, CSS or scripts supplied from Drive,
  minification and bundling.
