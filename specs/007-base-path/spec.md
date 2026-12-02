# Feature Specification: Sites Served Under a Base Path

**Feature Branch**: `007-base-path`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Serve sites under a base path, such as GitHub Pages project
sites (`https://<org>.github.io/<repo>/`). Every URL the CMS emits must work under that
prefix. Default is no base path. The build state must no longer be served with the site.
Add `.nojekyll`. Validate with Senda on GitHub Pages through the publishing toolbar."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A site works under a subfolder (Priority: P1)

A site owner publishes to a host that serves the site under a subfolder, such as
`https://concriz-sistemas.github.io/senda-site/`. They set the site address with that
subfolder in the site configuration. Every page then works under it:
- links between pages, the navigation, breadcrumbs, lists, teasers and cards;
- images, the theme's styles, fonts and icons;
- scripts, search, and the logo's home link.

**Why this priority**: without it, a site on a project host shows unstyled pages and broken
links, so it cannot be published there at all.

**Independent Test**: build the sample site with the address
`https://concriz-sistemas.github.io/senda-site` and browse it under `/senda-site/`. No
request goes outside the subfolder, and no link, image, style or script fails.

**Acceptance Scenarios**:

1. **Given** a site address with a path, **When** the site is built, **Then** every link and
   file reference in every page starts with that path, or is relative to the page.
2. **Given** the theme's stylesheets reference fonts and icons, **When** the site is built
   with a base path, **Then** those references work under it.
3. **Given** a visitor searches, **When** the search loads its index, **Then** it finds the
   index under the base path and its results link under it.
4. **Given** a site address without a path, **When** the site is built, **Then** the output is
   identical to today's.

---

### User Story 2 - Addresses for machines include the base path (Priority: P1)

Search engines and social networks receive full addresses that include the subfolder:
- canonical links, share links and the sitemap;
- the robots file's sitemap line;
- redirects declared in the site configuration, whose source and destination are given as
  site paths.

**Why this priority**: wrong absolute addresses send visitors and crawlers to pages that do
not exist.

**Independent Test**: check the sitemap, a canonical link, a share link and a redirect of
the sample site built with a base path.

**Acceptance Scenarios**:

1. **Given** a base path, **When** the sitemap is built, **Then** each entry is the full
   address under it.
2. **Given** a redirect from `/trips` to `/adventures/`, **When** it is written for the host,
   **Then** both sides include the base path.

---

### User Story 3 - The build state is not part of the public site (Priority: P2)

The incremental build keeps a record of the Drive files it read. That record stays with the
publishing target, so the next build is still incremental, but visitors can no longer
download it from the site.

**Why this priority**: it lists the Drive file IDs of the whole site; they grant no access,
but they reveal its structure for no reason.

**Independent Test**: publish twice. The second build is incremental, and requesting the
build state from the site answers "not found".

**Acceptance Scenarios**:

1. **Given** a published site, **When** someone requests the build state from the site,
   **Then** it is not served.
2. **Given** a second build of the same target, **When** it runs, **Then** it reads the state
   kept by the first and rebuilds only what changed.

---

### User Story 4 - GitHub Pages serves every file (Priority: P2)

On GitHub Pages, files and folders whose names start with an underscore are served too.
GitHub Pages otherwise hides them, which would break, for example, files the theme might
ship that way.

**Independent Test**: the published output contains the marker that disables that
processing, and files beginning with an underscore are reachable.

### User Story 5 - robots.txt edited in Drive (Priority: P3)

The site owner controls `robots.txt` from Drive: an optional `robots` tab in `site.config`
holds its lines. The CMS adds the sitemap line itself and keeps previews closed, whatever
the tab says.

**Why this priority**: sites normally live at the root of their own domain, where crawlers
read `robots.txt`. Owners need to block or allow paths without a developer.

**Independent Test**: add a `robots` tab with `User-agent: *` and `Disallow: /private/`.
The published `robots.txt` has those lines and the sitemap line. The preview still answers
`Disallow: /`.

### Edge Cases

- **A base path written with or without slashes** (`senda-site`, `/senda-site/`): normalized
  to one form.
- **A domain with a path and an explicit base path that disagree**: the explicit setting
  wins, and a configuration warning is shown.
- **Links an editor wrote as plain site paths** (`/magazine/`) in a Doc: they are site
  paths and get the base path, exactly like resolved Drive links.
- **External links, anchors (`#section`), `mailto:` and `tel:`**: untouched.
- **An existing build state served at the old place**: a target published before this
  feature still has it at the root. The first build after the change moves it and removes
  the public copy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sites MUST accept an optional base path, set explicitly or taken from the path
  of the site address. When it is absent, the output is unchanged.
- **FR-002**: Every reference to a page of the site that the CMS writes MUST include the base
  path, whether it comes from:
  - a resolved Drive link, the navigation, a breadcrumb, a list, a teaser, a card, a
    profile or a share link;
  - the logo's home link;
  - a site path an editor typed.
- **FR-003**: Every reference to a file the CMS publishes MUST include the base path:
  - images;
  - the site stylesheet;
  - theme stylesheets, scripts and fonts, and the references inside those stylesheets;
  - CMS scripts and the search index.
- **FR-004**: Full addresses MUST include the base path: canonical, share, sitemap entries
  and the robots file's sitemap line.
- **FR-005**: Redirects MUST be written with the base path on both sides.
- **FR-006**: The build state MUST be kept with the publishing target but outside the files
  the host serves. A state left at the old place MUST be read once and then removed.
- **FR-007**: The published output MUST include the marker that makes GitHub Pages serve
  every file as is.
- **FR-009**: `robots.txt` MUST take its lines from an optional `robots` tab of
  `site.config` when present. The CMS still adds the sitemap line, previews stay fully
  closed, and an empty or missing tab keeps today's file.
- **FR-008**: A configuration warning MUST explain a base path that disagrees with the
  address's path, in every catalog language.

### Key Entities

- **Site address**: the public address of the site; its path, if any, is the base path.
- **Base path**: the prefix every site reference starts with; empty by default.
- **Build state**: the record of Drive files read and of which pages depend on them; kept
  next to the published files, never served.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The sample site published under a subfolder loads every page with zero failed
  requests for links, images, styles, fonts or scripts.
- **SC-002**: Sites without a base path produce byte-for-byte the same pages as before.
- **SC-003**: The build state cannot be downloaded from the published site.
- **SC-004**: A second publish after a one-page change rebuilds only the affected pages.

## Assumptions

- The host serves the target branch as is: GitHub Pages from a branch, or any static host.
- Custom domains, Cloudflare preview hosting and per-page releases are out of scope.
- Sites normally live at the root of their own domain. The base path serves project hosts,
  previews and test environments under a subfolder. A `robots.txt` there is not read by
  crawlers, which is a host limitation; owners use their own domain or Search Console.
- The sample site is published from its public repository on GitHub Pages, at
  `https://concriz-sistemas.github.io/senda-site/`.
- Theme authors write references inside their stylesheets relative to the stylesheet file,
  as they do today; the CMS rewrites them.
