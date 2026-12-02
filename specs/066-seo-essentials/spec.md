# Feature Specification: SEO essentials

**Feature Branch**: `066-seo-essentials` (work goes straight to `main`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "SEO essentials for published sites: link relations by site rules (nofollow, sponsored), robots.txt naming the sitemap on live builds, structured data (JSON-LD), and more SEO warnings in the editor. Lighthouse must stay at 100."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mark outgoing links as nofollow or sponsored (Priority: P1)

A site owner links to partners, affiliates and payment pages, and wants search engines to
know which links are paid or not endorsed. In the site settings they say "every link that
leaves the site is nofollow", or name the domains that are nofollow, and name the domains
whose links are sponsored. Every page of the site, whatever component holds the link and
wherever the site is stored (Google Drive, a folder, GitHub), publishes those links with
the matching relation. The editor shows the same links unchanged; only the published
markup carries the relation.

**Why this priority**: The owner asked for it by name; it is the only item with a legal
and commercial side (paid links must be marked) and it works the same on every storage.

**Independent Test**: Set `sponsored_links` to one domain and `nofollow_links` to
`external` on a test site, build it, and read the links of a page: links to that domain
carry `sponsored` and `nofollow`, other outgoing links carry `nofollow`, links inside the
site carry nothing.

**Acceptance Scenarios**:

1. **Given** `nofollow_links` is `external`, **When** the site is built, **Then** every
   link to another host carries `rel="nofollow"` and links to the site's own pages carry no
   relation.
2. **Given** `nofollow_links` lists `example.com`, **When** a page links to
   `https://shop.example.com/x` and to `https://other.org/`, **Then** only the first link
   carries `nofollow` (a listed domain covers its subdomains).
3. **Given** `sponsored_links` lists `pay.example`, **When** a button links there, **Then**
   it carries `rel="sponsored"`; when it also matches the nofollow rule it carries both.
4. **Given** no rule is set, **When** the site is built, **Then** the published links are
   exactly as before this feature.
5. **Given** the owner opens Settings in the author interface, **When** they fill the two
   new fields and save, **Then** the next build applies them.

---

### User Story 2 - Search engines find the sitemap (Priority: P2)

A site with its own domain is published. Search engines that fetch `/robots.txt` find that
everything may be crawled and where the sitemap is, without the owner registering the
site in a search console.

**Why this priority**: Without it a new site's pages are found only by links from other
sites or by a manual registration.

**Independent Test**: Build a site with a domain: `/robots.txt` allows everything and names
`https://<domain>/sitemap.xml`. Build one without a domain: no `/robots.txt`. Build a
preview: the closed `robots.txt` is unchanged.

**Acceptance Scenarios**:

1. **Given** the site has a domain, **When** it is built for publishing, **Then**
   `/robots.txt` allows every crawler and names the sitemap's absolute address.
2. **Given** the site has no domain, **When** it is built, **Then** no `/robots.txt` is
   written (a relative sitemap address is not valid there).
3. **Given** a preview build, **When** it is built, **Then** `/robots.txt` still closes the
   whole site, as today.

---

### User Story 3 - Rich results from structured data (Priority: P3)

Search engines read what a page is: the site and its owner on the home page, an article
with its date, and where the page sits in the site. Results can then show the site name,
the article date and the breadcrumb trail.

**Why this priority**: Improves how results look; no visible change on the site.

**Independent Test**: Build the demo site and read the structured data in the head of the
home page, of a dated page and of a nested page; validate it as JSON and against the
expected types.

**Acceptance Scenarios**:

1. **Given** the home page of a language, **When** it is built, **Then** its head describes
   the WebSite (name, address, language) and the Organization (name, address, logo when the
   site has one).
2. **Given** a page with a date, **When** it is built, **Then** its head describes an
   Article with its headline, publication date, language and share image when it has one.
3. **Given** a page below the home page (for example `/en/guide/install/`), **When** it is
   built, **Then** its head describes the breadcrumb trail from the home page to it, using
   the titles of the pages on the way; a level without a page is left out.
4. **Given** a title containing `</script>` or quotes, **When** it is built, **Then** the
   structured data stays valid and cannot end the script element.
5. **Given** the site has no domain, **When** it is built, **Then** addresses in the
   structured data are left out rather than written relative.

---

### User Story 4 - Warnings for images without descriptions and links to missing pages (Priority: P3)

An editor sees, in the editor's warnings for a page, which images have no description and
which links inside the site point at an address no page has, so they can fix them before
publishing.

**Why this priority**: Missing image descriptions hurt accessibility and image search;
broken internal links hurt both visitors and crawlers. Duplicate titles, a page without a
title and links to deleted Docs are already warned about.

**Independent Test**: A page with an image without a description and a link to `/en/nowhere/`
shows two warnings; adding the description and fixing the link clears them.

**Acceptance Scenarios**:

1. **Given** an image whose description is empty or is only its file name, **When** the
   page is built or opened in the editor, **Then** a `missing_alt` warning names the image.
2. **Given** a link to an address inside the site that no page, asset or generated file
   has, **When** the page is built, **Then** a `broken_internal_link` warning names the
   address and the link text.
3. **Given** a link to an address that exists, an anchor on the same page, or another host,
   **When** the page is built, **Then** no such warning is shown.

### Edge Cases

- A link to the site's own domain written in full (`https://senda.com/en/`) is internal:
  no nofollow from `external`.
- Domain rules ignore letter case, a leading `www.` and a trailing dot or slash; an entry
  that is not a domain is ignored with a warning.
- `mailto:`, `tel:` and in-page anchors are never given a relation.
- A sponsored domain that is also internal is a configuration mistake: the link stays
  without relation and a warning is shown.
- Item detail pages (content types) get the same structured data rules as pages.
- A page marked `noindex` still gets its structured data (harmless) but is not in the
  sitemap, as today.
- The breadcrumb of a page directly under a language's home has two entries.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The site settings MUST accept `nofollow_links`, either `external` or a
  comma-separated list of domains, and `sponsored_links`, a comma-separated list of
  domains. Both default to empty.
- **FR-002**: When a published link's host matches a rule (the domain itself or a
  subdomain of it), the link MUST carry `nofollow`, `sponsored` or both in its `rel`, for
  links in rich text, link cells, buttons, navigation and every component, on every
  storage.
- **FR-003**: `external` MUST match every link whose host is not the site's own domain;
  links without a host (relative) are internal.
- **FR-004**: The author interface's Settings MUST show the two fields with their hints and
  write them like the other settings; invalid entries are refused with a message.
- **FR-005**: A build for publishing of a site with a domain MUST write `/robots.txt`
  allowing all crawlers and naming the sitemap's absolute address. Without a domain no
  `/robots.txt` is written. Preview builds keep their closed `/robots.txt`.
- **FR-006**: Every published page MUST carry structured data: WebSite and Organization on
  each language's home page; Article on pages with a date; BreadcrumbList on pages below
  a home page. Values come from the site settings and page properties already present.
- **FR-007**: The structured data MUST be valid JSON that cannot end its script element,
  whatever the content.
- **FR-008**: Structured data MUST NOT break the published Content Security Policy nor
  lower any Lighthouse category below 100.
- **FR-009**: Images without a description (empty, or only the file name) MUST produce a
  `missing_alt` warning naming the image.
- **FR-010**: A link to an address inside the site that matches no published page, asset or
  site file MUST produce a `broken_internal_link` warning naming the address.
- **FR-011**: Every new warning code MUST have its `editor.warning.<code>` text in every
  locale.
- **FR-012**: A site without the new settings MUST publish exactly the same pages as
  before, apart from the added structured data and `robots.txt`.

### Key Entities

- **Link rule**: a site-wide statement, either "every outgoing link" or a set of domains,
  with the relation it adds (nofollow or sponsored).
- **Structured data block**: the description of what a page is (site, organization,
  article, breadcrumb), derived from settings and page properties, written into the page
  head.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a test site with both rules set, 100% of links to the listed domains carry
  the right relation and 0 internal links carry one, on Drive, folder and GitHub storage.
- **SC-002**: All starter sites and the seedpage.uk site keep 100 in the four Lighthouse
  categories.
- **SC-003**: The structured data of the home page, a dated page and a nested page passes
  a JSON parse and has the expected types and required properties.
- **SC-004**: A crawler that knows only the domain reaches the sitemap in one request.
- **SC-005**: Seeded faults (one image without a description, one link to a missing address)
  each produce exactly one warning; a clean page produces none.

## Assumptions

- Domain rules apply site-wide; a per-link choice is out of scope (a Google Docs link
  cannot hold a relation, and the rules must work the same on every storage).
- `noopener` is not needed: published links do not open new windows.
- The `robots.txt` reversal of the core-model decision ("SeedPage writes no robots.txt")
  was approved by the owner on 2026-12-02 and is recorded in `docs/design/`.
- Structured data uses schema.org vocabulary in JSON-LD, the format search engines
  recommend; the Organization's logo is the site setting `logo` when it resolves to an
  image.
- Pages are dated through the existing `date` page property; no new property is added.
