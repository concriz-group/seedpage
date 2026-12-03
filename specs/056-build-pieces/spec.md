# Feature Specification: Build from precompiled pieces

**Feature Branch**: `056-build-pieces`
**Created**: 2026-11-29
**Status**: Implemented (2026-12-03), except page content kept between builds (postponed, tasks.md Phase 5)
**Input**: User description: "Build from precompiled HTML pieces, like Adobe's Sling Dynamic Include but at build time: the static output stays full HTML on every page, but the build keeps rendered pieces with what each used, rebuilds only the pieces whose inputs changed and joins them into the pages. The menu's current page and the language switcher's targets are set by their scripts so the header is the same on every page. Parsed Docs are kept between builds. A test compares joined pages with pages rendered from scratch. Measure before and after on a generated 3000-page site."

## Problem

A published site is plain files: every page carries its own header, footer and menus, because
GitHub Pages has no include when serving, and full pages open in one request, work without
scripts and show their menus to search engines. That stays.

The cost is in the build. A change to the header (or anything every page shows) rebuilds every
page from scratch. On a site kept in Google Drive this reads every page's Doc from Google again.
The owner estimated a 3000-page site: at Google's usual read limit that is ten minutes or more
for a one-word change in the menu. A new page also rebuilds the whole site, because menus and
lists may show it.

The owner asked for what Adobe's Sling Dynamic Include does, but at build time: keep each piece
of HTML already rendered, render again only the pieces whose inputs changed, and join the pieces
into full pages. Pages are still complete files; only the work to make them shrinks.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A header change rebuilds in seconds (Priority: P1)

The person changes a link in the site's header fragment (or its footer) and publishes. The build
renders the header once per language and joins it into every page that shows it, without reading
any page's content from Google again. The published pages are the same as a full rebuild would
make.

**Why this priority**: it is the case that made the owner ask; every page of a site shows its
header and footer, so today it is the most expensive change and one of the most common.

**Independent Test**: on the generated 3000-page site, build once, change the header fragment,
build again: time it, count the content reads, and compare every page with a build from scratch.

**Acceptance Scenarios**:

1. **Given** a built site of 3000 pages kept in Drive, **When** the header fragment's text changes
   and the site is built, **Then** the header is rendered once per language, no page's Doc is read
   again, and every page shows the new header.
2. **Given** the same change, **When** the joined pages are compared with pages rendered from
   scratch, **Then** they are identical, byte for byte.
3. **Given** a footer change on a site where some pages use a template without that footer,
   **When** the site is built, **Then** only the pages that show that footer are written again.

---

### User Story 2 - The header is the same on every page (Priority: P1)

The menu marks the page being shown, and the language switcher leads to the same page in the
other language. Both differ from page to page today, which would force one header per page. The
menu's current page and the switcher's targets are set in the browser by their scripts, so the
header's HTML is one piece per language.

**Why this priority**: without it User Story 1 renders the header 3000 times instead of once.

**Independent Test**: build a site with two languages; the header's HTML is identical on all
pages of a language; in a browser the current page is marked in the menu and the switcher leads
to the page's translation; with scripts off the menu works without the mark and the switcher
leads to the other language's home.

**Acceptance Scenarios**:

1. **Given** a page open in a browser, **When** the page loads, **Then** its own link in the menu
   is marked as the current page, for sight and for screen readers.
2. **Given** a page with a translation, **When** the visitor picks the other language,
   **Then** they reach that page's translation; for a page without one, that language's home.
3. **Given** scripts turned off, **When** the page is shown, **Then** the menu lists every link
   without a mark and the switcher leads to each language's home.
4. **Given** the published site, **When** the automated quality audit runs, **Then** every
   starter still scores as before (accessibility, best practices, SEO and performance at 100).

---

### User Story 3 - A changed or new page rebuilds what shows it (Priority: P2)

Editing one page renders that page's own content again and joins it with the pieces already
rendered. A new, removed or renamed page renders again only the pieces that show the list of
pages (menus, lists of news, teasers, the sitemap, the search index) and the pages using them,
not the whole site.

**Why this priority**: the most frequent change of all is a page's own text; a new news item is
the next. Both should cost close to one page.

**Independent Test**: on the generated site, change one page's text, then add one page: time
each build, count the pages written, compare with a build from scratch.

**Acceptance Scenarios**:

1. **Given** a built site, **When** one page's text changes, **Then** only that page is rendered,
   and pages that show its summary are written again only when the summary changed (as today).
2. **Given** a built site whose menu is in the header, **When** a page is added under the menu's
   root, **Then** the header is rendered once per language and joined into every page, and no
   other page's content is rendered again.
3. **Given** a built site with a news list, **When** a news page is added outside any menu,
   **Then** the list's page, the sitemap and the search index are rebuilt, and the other pages
   are not written again.

---

### User Story 4 - Builds read only changed content (Priority: P2)

A build reads from Google only the Docs and Sheets changed since the last build; everything else
comes from what was read before, as the author interface already does.

**Why this priority**: reading is the larger cost on a Drive site and the reason a full build
takes minutes; it also spares Google's read limit, which today makes long builds pause.

**Independent Test**: build twice with no change: the second build reads no Doc. Change one Doc:
only that one is read.

**Acceptance Scenarios**:

1. **Given** a built site, **When** it is built again with nothing changed, **Then** no Doc or
   Sheet content is read again.
2. **Given** a Doc edited in Google Docs, **When** the site is built, **Then** that Doc is read
   again and its new content is published.
3. **Given** what was kept is missing or unreadable, **When** the site is built, **Then** the
   build reads from Google and works as it does today.

---

### User Story 5 - Numbers before and after (Priority: P3)

A generated test site of 3000 pages (with a header, footer, menu, two languages and news lists)
is timed before the change and after it: a full build, a header change, a page change and a new
page, on a site kept in a folder and on the fake Drive slowed to Google's read limit.

**Why this priority**: it proves the gain and keeps it from regressing; the owner asked for
numbers rather than estimates.

**Independent Test**: run the measurement; it prints the four timings for both kinds of site.

**Acceptance Scenarios**:

1. **Given** the generated site, **When** the measurement runs, **Then** it reports the time and
   the number of pages rendered, pieces rendered and Docs read for each of the four builds.

### Edge Cases

- A piece whose rendering depends on the page it is in (a breadcrumb, a table of contents, a
  "related" list placed in a fragment): rendered with the page, not shared; the comparison test
  catches any piece wrongly shared.
- A site without a domain has no hreflang links: the page still carries the addresses of its
  translations for the switcher's script.
- A page whose template, theme, layout widths or component markup changed: everything that uses
  them renders again (a theme or SeedPage version change still rebuilds the whole site).
- Each page's styles and scripts include those of the components in the pieces it joins; a
  component added to the header adds its styles to every page.
- Kept pieces from an older SeedPage version, or damaged: ignored and rendered again.
- The author interface's preview of a single page, template or fragment keeps working and shows
  the same HTML as the published page (minus the editor's annotations).
- A page in a language whose header differs (its own fragment folder): its own header piece.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The published output MUST stay complete HTML files, one per page, served as they
  are by any static host; no include, script or server work at serving time is needed to show a
  page's content, header or footer.
- **FR-002**: The build MUST keep each rendered piece (each page's own shell, each fragment per
  language, each page's content) together with what it used, between builds.
- **FR-003**: The build MUST render a piece again only when something it used changed, and MUST
  write a page again only when one of its pieces changed.
- **FR-004**: Joined pages MUST be identical, byte for byte, to the same pages rendered from
  scratch; a test MUST check this over whole sites (the demo site and every starter).
- **FR-005**: The menu MUST mark the current page in the browser (visible and announced to screen
  readers); its HTML MUST be the same on every page of a language.
- **FR-006**: The language switcher's HTML MUST be the same on every page of a language, leading
  to each language's home; in the browser it MUST lead to the current page's translation when
  there is one.
- **FR-007**: Each page MUST carry the addresses of its translations in its own shell (the
  hreflang links when the site has a domain).
- **FR-008**: A page added, removed or moved MUST render again only the pieces that show the list
  of pages and write again only the pages that use them, plus the sitemap and search index.
- **FR-009**: Builds MUST read again only the Docs and Sheets changed since they were last read,
  including changes made directly in Google Docs and Sheets.
- **FR-010**: A change to the theme, a template, the site settings or SeedPage's version MUST
  still rebuild every page that uses them.
- **FR-011**: Kept pieces and content that are missing, from another version or unreadable MUST
  be ignored, and the build MUST fall back to rendering and reading as today.
- **FR-012**: A measurement MUST generate a 3000-page test site and time a full build, a header
  change, a page change and a new page, on a folder site and on the fake Drive slowed to Google's
  read limit, reporting pages rendered, pieces rendered and Docs read.
- **FR-013**: The published starters MUST keep their quality audit scores (100 in each category).

### Key Entities

- **Piece**: a part of a page rendered once and kept: a page's own shell (its head, title,
  language, translations), a fragment in a language, a page's content. It has what it used and a
  stamp of each.
- **Join**: a page made by putting its pieces together; it knows which pieces it holds.
- **Kept content**: the Docs and Sheets read before, each with the time Google last saw it
  changed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the 3000-page test site kept in Drive (at Google's read limit), a header change
  is published in under 1 minute, from 10 minutes or more today.
- **SC-002**: On the same site kept in a folder, a header change builds in under 10 seconds.
- **SC-003**: A one-page text change builds in under 5 seconds on either kind of site.
- **SC-004**: A new news page outside any menu writes fewer than 10 pages besides itself.
- **SC-005**: A second build with nothing changed reads no content from Google.
- **SC-006**: 100% of pages match a build from scratch in the comparison test.
- **SC-007**: Every starter keeps 100 in each quality audit category.

## Assumptions

- Google's default limit for reading Docs is about 300 reads per minute per person; the slowed
  fake Drive uses that figure.
- The author interface's kept copies of Docs (with their expiry for image addresses) are the
  base for kept content; images whose addresses expired are read again.
- The current measure of what a page uses (its dependencies and the summaries it shows) is right
  and is refined per piece, not replaced.
- Menus and switchers already have a script (the menu's toggle on narrow screens); marking the
  current page adds to it.
- A theme or SeedPage version change rebuilding everything is acceptable; it is rare.
- Hosting stays as is: GitHub Pages publishes the changed files; no Cloudflare Worker.

## Out of Scope

- Includes when serving (edge or server side includes, client-side loading of the header).
- Builds on a schedule (pages that change with the date).
- Changing how the site is published or uploaded.
