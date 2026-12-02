# Feature Specification: Reference Parity Components

**Feature Branch**: `005-reference-parity`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Close the gaps found by mapping every page of the WKND reference (docs/design/sample-site.md): breadcrumb without a home item by default and a configurable one; a profile component for author bios and team grids; share links; a facts component for structured details; list-pages filtered by tag, related pages, a dated variant and a tag filter bar; an image-only carousel; a wide image above the article breadcrumb; the senda theme and the Senda sample content for all of it."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lists by tag with a filter bar (Priority: P1)

An editor tags each page (`tags` in its metadata) and lists a folder as cards that visitors
can filter by tag ("All", "Climbing", "Cycling"…). Adding a tagged page makes it appear
under its tags on the next build, with no manual list to maintain.

**Why this priority**: The reference "Adventures" page is built this way, and it is the most
visible dynamic behavior still missing.

**Independent Test**: A folder of pages tagged climbing, cycling and skiing, listed with
`list-pages (cards, filter)`:
- the filter shows "All" plus one button per tag present, in alphabetical order;
- choosing a tag shows only its pages;
- without scripts, every card shows.

**Acceptance Scenarios**:

1. **Given** `list-pages (cards)` with a `tag | climbing` row, **When** built, **Then** only
   pages tagged climbing are listed.
2. **Given** `list-pages (cards, filter)`, **When** viewed with scripts, **Then**:
   - a group of filter buttons appears ("All" first, then the tags of the listed pages);
   - the selected button is announced as pressed;
   - choosing one hides the cards without that tag;
   - the number of visible results is announced.
3. **Given** the same list without scripts, **When** viewed, **Then** all cards are visible
   and no filter buttons are shown.
4. **Given** `list-pages (related)` on a tagged page, **When** built, **Then** it lists other
   pages that share at least one tag, most shared tags first, then newest, honoring
   `limit`.
5. **Given** `list-pages (dates)`, **When** built, **Then** each item shows its title linked
   and its date, formatted for the site language.
6. **Given** a tag written with different case or spaces on different pages ("Rock
   Climbing", "rock-climbing"), **When** listed, **Then** they count as one tag with one
   button, labeled as first written.

---

### User Story 2 - Profiles for authors and teams (Priority: P1)

An editor writes one Doc per person (photo, name, roles, social links) as a fragment, and
reuses it:
- as the author bio at the end of articles;
- in a grid of profiles on the team page.

**Why this priority**: Both the reference articles and the "About us" page rely on it, and
the one-fragment-per-person approach is how the reference reuses people.

**Independent Test**: A `profile` table with a photo, a name, roles and three social links
renders a profile card. The same fragment included twice shows the same person in two
places. A `profiles` grid of four fragments renders four cards side by side on wide
screens.

**Acceptance Scenarios**:

1. **Given** a `profile` table with a photo, name, roles ("Photographer | Writer") and
   links, **When** built, **Then** the card shows:
   - the photo with the name as its text alternative;
   - the name as a heading and the roles as text;
   - the links as a group, where links to known social sites get an accessible name of
     that site ("Instagram").
2. **Given** an article page with an `author` metadata pointing to a person's fragment,
   **When** built, **Then** the byline under the title says "By {name}" and the person's
   profile appears where the article template places it.
3. **Given** `profiles` with several fragment links, **When** built, **Then** they render as
   a grid of cards that adapts to the region's width.
4. **Given** a profile without a photo, **When** built, **Then** the card shows the
   person's initials in its place.

---

### User Story 3 - Share links (Priority: P2)

Visitors share an article or a trip on common networks or by e-mail, through plain links
that open the network's share page with the page address. No third-party scripts and no
tracking.

**Why this priority**: Present on every reference article and adventure; simple and
privacy-safe.

**Independent Test**: A `share` block on a page renders links to share that page's canonical
address and title on the configured networks. The page loads no script from any network.

**Acceptance Scenarios**:

1. **Given** a `share` block with no settings, **When** built, **Then** it renders a
   labeled group ("Share this page") with links for e-mail, Facebook, X and LinkedIn, each
   carrying the page's full address (site domain plus path) and title, encoded.
2. **Given** a `share` block listing networks (`networks | whatsapp, email`), **When** built,
   **Then** only those appear, in that order. Unknown names are ignored with a warning.
3. **Given** the site has no domain configured, **When** built, **Then** the block renders
   nothing and a warning asks for the domain.

---

### User Story 4 - Facts and image-only carousels (Priority: P2)

An editor shows a trip's key facts (activity, length, group size, difficulty, price) as a
clear list of labels and values. They can also show a gallery of photos that visitors
browse one at a time.

**Why this priority**: The reference adventure page shows both above the fold.

**Independent Test**: A `facts` table of six key/value rows renders as six label/value
pairs. A `carousel (gallery)` with four photos renders four slides without warnings.

**Acceptance Scenarios**:

1. **Given** a `facts` table with label | value rows, **When** built, **Then** it renders as
   a description list in order, with rich text values allowed.
2. **Given** `carousel (gallery)` whose rows hold only images, **When** built, **Then**:
   - every image is a slide;
   - slides are labeled "{n} of {total}" and the images keep their own alternative text;
   - no warning is raised for missing titles.

---

### User Story 5 - Breadcrumb without a home item by default (Priority: P2)

Breadcrumbs start at the section, as in the reference ("Magazine › Western Australia"). An
editor can add a home item, labeled "Home" in the site's language, or with their own
label.

**Why this priority**: The current breadcrumb starts with the home page's title, which is
long and not what sites do.

**Independent Test**:
- the default breadcrumb on `/magazine/surf/` reads "Magazine › Surf";
- `breadcrumb (home)` reads "Home › Magazine › Surf" (or "Início" on a pt-BR site);
- a `home | Start` row reads "Start › Magazine › Surf".

**Acceptance Scenarios**:

1. **Given** a default `breadcrumb`, **When** built, **Then** the first item is the top-level
   section, not the home page.
2. **Given** `breadcrumb (home)`, **When** built, **Then** a first item links to `/` with the
   localized "Home" label, which the `messages` tab can override.
3. **Given** a `home | <label>` row in the block, **When** built, **Then** that label is
   used.
4. **Given** a page one level deep (`/faqs/`), **When** built with the default breadcrumb,
   **Then** nothing renders, because a single item carries no information.

---

### User Story 6 - Article hero image (Priority: P3)

An article opens with a wide photo above the breadcrumb and title, as in the reference. The
photo is the article's own image, with no duplicate in the body.

**Why this priority**: A visual detail of the reference that templates and layouts can
already almost express.

**Independent Test**: An article whose metadata names an `image` renders it in the hero
region, at the wide width, above the breadcrumb.

**Acceptance Scenarios**:

1. **Given** an article template with a `page-image` block in its hero region and an article
   with an `image` in its metadata, **When** built, **Then** the hero shows that image with
   the article title as its text alternative.
2. **Given** an article without an `image`, **When** built, **Then** the hero region renders
   nothing and the page has no empty space.

---

### User Story 7 - Senda reaches the reference (Priority: P3)

The Senda sample site gets:
- authors as profile fragments and an About page with contributor grids;
- an FAQ with image, accordion and help sidebar;
- adventures with tags, facts, galleries and tabs;
- an Adventures page filtered by tag;
- share links and related articles;
- photos matched to each topic.

**Why this priority**: It proves the feature end to end on the reference design.

**Independent Test**: Build the Senda folder and compare the magazine, an article, the
adventures page, an adventure, the FAQ and About us with the reference at 375, 900 and
1400px, with zero warnings.

**Acceptance Scenarios**:

1. **Given** the rebuilt Senda content, **When** built, **Then** every page type of the
   reference has its counterpart with the same sequence of components.
2. **Given** the Senda theme, **When** viewed, **Then**:
   - accordion items show plus/minus icons;
   - profile photos are round;
   - share and social links are icon buttons;
   - the filter bar looks like the reference's tabs.

---

### Edge Cases

- A page lists itself under `related`: it is excluded.
- A tag filter where only one tag exists: the bar still shows "All" plus that tag.
- A `profiles` grid with a link that is not a profile fragment: skipped, with a warning.
- A `profile` with social links to unknown sites: shown as ordinary links, using the link
  text.
- `share` on a page with `noindex`: still renders; sharing is the visitor's choice.
- `facts` with an odd row (one cell): rendered as a label with an empty value, with a
  warning.
- A gallery carousel with a single image: renders the image without controls, with the
  existing single-item warning.
- `author` metadata pointing to a fragment without a `profile` block: no byline, with a
  warning.

## Requirements *(mandatory)*

### Functional Requirements

**Lists**

- **FR-001**: `list-pages` MUST accept a `tag | <tag>` setting that keeps only pages with that
  tag. Tags are compared by normalized form (case, spaces and accents ignored).
- **FR-002**: `list-pages (filter)` MUST render every listed card plus, when scripts run, an
  accessible group of toggle buttons ("All" and one per tag present, alphabetical). The
  pressed state and the visible count are announced. Without scripts, all cards show and
  no buttons appear.
- **FR-003**: `list-pages (related)` MUST list pages sharing at least one tag with the current
  page, excluding it, ordered by number of shared tags, then date, then path, honoring
  `limit`.
- **FR-004**: `list-pages (dates)` MUST show each item's date formatted for the site language.
- **FR-005**: The filter script MUST be a CMS component script, loaded only where used, like
  the other component scripts.

**Profiles**

- **FR-006**: The CMS MUST provide `profile` with:
  - photo;
  - name;
  - roles;
  - links, where known social sites get an accessible name;
  - initials when there is no photo.
- **FR-007**: The CMS MUST provide `profiles`, a grid built from links to fragments that
  contain a `profile`. Other links are skipped with a warning.
- **FR-008**: Page metadata `author` (a fragment name or link) MUST produce a byline ("By
  {name}") and make the author's profile available to a `page-author` block placed by a
  template. The author fragment becomes a dependency of the page.

**Sharing and facts**

- **FR-009**: The CMS MUST provide `share`, a group of plain links to share the page's full
  address and title by e-mail, Facebook, X and LinkedIn by default. A `networks` row picks
  others from a fixed list that includes WhatsApp. No third-party scripts.
- **FR-010**: `share` MUST require a configured site domain and warn when it is missing.
- **FR-011**: The CMS MUST provide `facts`, rendering label | value rows as a description
  list.

**Carousel, breadcrumb, hero**

- **FR-012**: `carousel (gallery)` MUST accept image-only rows without title warnings.
- **FR-013**: `breadcrumb` MUST start at the top-level section by default and render nothing
  when only one item would remain.
- **FR-014**: `breadcrumb (home)` MUST add a home item labeled by `site.breadcrumb.home` from
  the catalogs. A `home | <label>` row overrides the label.
- **FR-015**: The CMS MUST provide `page-image`, which renders the current page's metadata
  image, or nothing. It is meant for template hero regions.

**Cross-cutting**

- **FR-016**: All new visitor texts MUST come from the locale catalogs:
  - "Share this page" and the network names;
  - "By {name}", "Home";
  - "Filter", "All";
  - "{count} results".
- **FR-017**: New warnings MUST have texts in every catalog.
- **FR-018**: New components MUST follow the naming convention and pass the namespace test.
- **FR-019**: The `senda` theme MUST style every new component to match the reference, and
  the Senda Drive content MUST be rebuilt to use them, with topic-matched photos.

### Key Entities

- **Tag**: a label in page metadata, compared in normalized form, displayed as first written.
- **Profile**: photo, name, roles and links of a person, kept in one fragment per person.
- **Author**: the profile an article points to through its metadata.
- **Share target**: a network with a share-link pattern taking the page address and title.
- **Fact**: a label and value pair.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Adding a tagged trip makes it appear under "All" and under its tags on the next
  build, with zero manual edits to list pages.
- **SC-002**: The filter bar is fully keyboard-operable, announces its state, and with scripts
  disabled 100% of cards remain visible.
- **SC-003**: One person's fragment is written once and appears in every article they wrote
  and on the team page. Editing it updates all of them on the next build.
- **SC-004**: Published pages load zero scripts from social networks.
- **SC-005**: Every reference page type (magazine, article, adventures, adventure, FAQ, about)
  has a Senda counterpart with the same component sequence and zero build warnings.
- **SC-006**: Breadcrumbs on Senda match the reference ("Magazine › …", "Adventures › …").

## Assumptions

- Share links use each network's public share URL pattern. The list is fixed in code and
  extended by code changes.
- Known social sites for profile icons:
  - Instagram;
  - Facebook;
  - X/Twitter;
  - LinkedIn;
  - YouTube;
  - TikTok.
- Dates are formatted with the site language's medium date style.
- Sign-in, "Members only" content and language navigation stay out of scope.
- Topic-matched photos come from Lorem Picsum by specific photo ID, chosen by looking at
  them.
