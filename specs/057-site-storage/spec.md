# Feature Specification: Where a site lives

**Feature Branch**: `057-site-storage`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Where a site lives, chosen in the setup wizard. Three choices: only on this computer (a local folder site for evaluating SeedPage); GitHub, with one public repository for sources and published pages together, or a private repository for the sources plus a public one for the published pages, both named by the person, with a plain explanation of why two are needed and what goes in each; Google Drive. A site only on this computer can move to GitHub (same repository choice, history kept) or to Google Drive (converted, nothing lost). The site list shows where each site lives. Publishing keeps working for every choice and must not assume one publishing target (Cloudflare Pages comes as a separate feature). Only published pages are public by default, as in Adobe Edge Delivery Services."

## Background

Today the wizard offers two places for a new site. Google Drive keeps the sources private
in the person's Drive; when the site is put online its pages go to a public repository that
holds only the published pages. GitHub creates, at the moment the site is made, one public
repository holding the sources (pages, settings, drafts, images) and later the published
pages too: everything is public from the first minute. There is no way to try SeedPage on a
site without creating something in Drive or a public repository.

The owner's rule: only the published pages are public by default. Sources are public only
when the person chooses it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Try SeedPage on this computer (Priority: P1)

A person who wants to evaluate SeedPage picks a starter in the wizard and chooses "Only on
this computer". The site is created in seconds without any Google or GitHub sign-in, opens
in the author interface, and can be edited, previewed and built like any other site. The
site list says it lives on this computer.

**Why this priority**: it removes every account and every public trace from a first try, and
it is what the SeedPage website itself needs first (seen locally before anything is public).

**Independent Test**: on a SeedPage with no Google and no GitHub connection, create a site
"Only on this computer" from any starter; edit a page, preview it; the site list shows it
with "This computer"; no network call to Google or GitHub was made.

**Acceptance Scenarios**:

1. **Given** SeedPage with no Google or GitHub connection, **When** the person creates a site choosing "Only on this computer", **Then** the site is created, opens in the author interface and is listed as living on this computer.
2. **Given** a site on this computer, **When** the person edits and saves a page, **Then** the change is kept with a readable entry in the site's own history on this computer.
3. **Given** the wizard's place step, **When** the person reads the "Only on this computer" choice, **Then** it says the site is for trying SeedPage, that nobody else can see it, that it is not backed up anywhere else, and that it can move to GitHub or Google Drive later.

---

### User Story 2 - A GitHub site whose sources stay private (Priority: P1)

A person choosing GitHub is asked how public the sources should be. The default is
"Private sources": two repositories are made, a private one for the sources (pages,
settings, drafts, images, history) and a public one for the published pages only. The wizard
suggests both names, lets the person change them and pick the owner (their account or an
organization), and explains in plain words why two are needed: GitHub Pages on a free plan
serves only public repositories, so the published pages go to a public one, while drafts and
settings stay private. The other choice, "Everything public", keeps today's single public
repository holding sources and published pages together.

**Why this priority**: it is the owner's requirement (only published pages public by
default) and today's GitHub choice breaks it.

**Independent Test**: with a GitHub connection, create a GitHub site with private sources;
check that the sources repository is private and holds the site's files, that no pages
repository content exists before publishing, then put the site online and check that the
published pages appear only in the public repository and the site is reachable at its address.

**Acceptance Scenarios**:

1. **Given** the wizard's GitHub choice, **When** the person continues without changing anything, **Then** "Private sources" is selected and two repository names are suggested, one marked private (sources) and one marked public (published pages).
2. **Given** "Private sources", **When** the site is created, **Then** a private repository holds the sources and the public repository for the pages is reserved under its name, empty of sources.
3. **Given** a GitHub site with private sources, **When** it is put online, **Then** only the built pages are sent to the public repository, the site is served from it, and the sources repository stays private.
4. **Given** "Everything public", **When** the site is created and put online, **Then** it behaves as today's GitHub site: one public repository with sources and published pages.
5. **Given** a repository name already taken in the chosen owner, **When** the person tries to create the site, **Then** the wizard says which name is taken and suggests a free one, before anything is created.
6. **Given** an organization that refuses new repositories from SeedPage, **When** the site is created, **Then** the person sees why before any repository is made, and no site is added to the list.

---

### User Story 3 - Move a site from this computer to GitHub (Priority: P2)

A person who tried SeedPage on this computer decides to keep the site. In the site list they
choose "Move to GitHub", go through the same choice as the wizard (private sources with two
repositories, or everything public), and the site keeps its whole history and goes on being
edited where it was.

**Why this priority**: without a way out, a local site is a dead end and the evaluation work
is lost.

**Independent Test**: create a local site, make three edits, move it to GitHub with private
sources; the sources repository shows the three edits in its history; the site list shows it
on GitHub; editing continues without reopening anything.

**Acceptance Scenarios**:

1. **Given** a site on this computer with edits, **When** the person moves it to GitHub, **Then** its history of edits is in the new sources repository and the site is listed as living on GitHub.
2. **Given** the move is interrupted (no network, GitHub refuses), **When** the person looks at the site list, **Then** the site is still on this computer, intact, and the move can be tried again.

---

### User Story 4 - Move a site from this computer to Google Drive (Priority: P2)

A person who tried SeedPage locally wants the site in Google Drive, to edit pages in Google
Docs. "Move to Google Drive" signs them in to Google if needed and converts the site: each
page becomes a Doc with the same components, settings become Sheets, links between pages and
to images keep pointing to the right place, images are uploaded. The result looks the same
when built.

**Why this priority**: the owner's concern is that work done locally must not be useless when
the person chooses Google. Same priority as moving to GitHub.

**Independent Test**: create a local site from each starter, edit a page, move it to Google
Drive (fake Drive in tests); build both; the published pages are equal except for addresses
that name Drive files.

**Acceptance Scenarios**:

1. **Given** a local site, **When** it is moved to Google Drive, **Then** every page, fragment, template, setting, content item, data collection and image exists in the new Drive site, and each page built from Drive shows the same content as before.
2. **Given** a page linking to another page and to an image, **When** the site is moved, **Then** in Drive the link opens the other page's Doc and the image shows from the site's assets.
3. **Given** a successful move, **When** the person looks at the site list, **Then** the site is listed as living in Google Drive and the local copy is in SeedPage's site trash, where it can be restored for the usual number of days.
4. **Given** the move fails halfway, **When** the person looks at the site list, **Then** the local site is still there and unchanged, and the partial Drive folder is named as unfinished so it can be removed.

---

### User Story 5 - See where each site lives (Priority: P3)

The site list shows, for each site, where it lives (this computer, GitHub with private
sources, GitHub everything public, Google Drive) with links to the places that exist (the
Drive folder, each repository) and, for a site on this computer, the two "Move to" actions.

**Why this priority**: it completes the picture; the other stories work without it, with
less clarity.

**Independent Test**: with one site of each kind in the list, each row names its place and
shows the right links and actions.

**Acceptance Scenarios**:

1. **Given** a GitHub site with private sources, **When** the list is shown, **Then** its row says "GitHub, private sources" and links both repositories, each marked private or public.
2. **Given** a site on this computer, **When** the list is shown, **Then** its row offers "Move to GitHub" and "Move to Google Drive" and no repository link.

---

### Edge Cases

- Putting a site on this computer online: the person is first asked to move it to GitHub or Google Drive; its sources are never left only on this computer while its pages are public.
- A GitHub plan that could serve Pages from a private repository: still two repositories; one rule for everyone, explained the same way.
- The person deletes the public pages repository on GitHub by hand: the next publish says it is missing and offers to create it again under the same name.
- Existing GitHub sites (single public repository, made before this feature) keep working unchanged and are shown as "GitHub, everything public".
- Existing Drive sites keep working unchanged; their pages repository is created on first publish as today.
- Two sites on this computer with the same name: folders get distinct names, as today.
- The sources repository name and the pages repository name are the same and the owner is the same: refused before creation.
- Moving to Drive a site using something Drive sites cannot hold: the move is refused before anything is created, naming what blocks it.
- Moving to Drive or GitHub while the site has a build running: the move waits for the build to end.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The wizard MUST offer three places for a new site: "Only on this computer", "GitHub" and "Google Drive", each with a plain one-sentence explanation of who can see what.
- **FR-002**: "Only on this computer" MUST create a working site with no Google or GitHub sign-in and no network call to either.
- **FR-003**: A site on this computer MUST keep a history of its changes on this computer, with readable entries, as GitHub sites do.
- **FR-004**: Choosing GitHub MUST ask how public the sources are, with "Private sources" (two repositories) selected by default and "Everything public" (one repository) as the other choice.
- **FR-005**: With "Private sources", the person MUST be able to see and change both repository names and the owner (their account or an organization they belong to); SeedPage MUST suggest free names.
- **FR-006**: The wizard MUST explain, next to the GitHub choice, why two repositories are needed and what each holds: the private one has pages, settings, drafts, images and history; the public one has only the published pages; on a free plan GitHub Pages serves only public repositories.
- **FR-007**: The sources repository of "Private sources" MUST be created private; the published pages MUST never be written to it and the sources MUST never be written to the public one.
- **FR-008**: Names and the owner's acceptance MUST be checked before anything is created; a failure in the middle of creation MUST leave no site in the list, and MUST name the repositories made in that attempt, which a retry reuses (removing them would need a second GitHub permission at a bad moment).
- **FR-009**: Putting online MUST work for "Private sources" (pages to the public repository), "Everything public" (as today) and Google Drive (as today), and MUST name the publishing target separately from where the sources live, so another target can be added without changing where sites live.
- **FR-010**: A site on this computer MUST offer "Move to GitHub" (same choices as FR-004 to FR-008), keeping its full history.
- **FR-011**: A site on this computer MUST offer "Move to Google Drive", converting pages, fragments, templates, settings, content models and items, data collections, tags and images, with links between them pointing to their new places.
- **FR-012**: A site moved to Google Drive MUST build to the same published content as before the move, apart from addresses that name Drive files.
- **FR-013**: After a successful move to Google Drive the local copy MUST go to SeedPage's site trash; after a failed move the local site MUST be unchanged.
- **FR-014**: Putting online a site on this computer MUST first offer to move it to GitHub or Google Drive.
- **FR-015**: The site list MUST show where each site lives and link the places that exist, each repository marked private or public.
- **FR-016**: Existing GitHub and Drive sites MUST keep working with no action from the person; existing GitHub sites are shown as "Everything public".
- **FR-017**: Every new text MUST exist in every interface language.

### Key Entities

- **Site place**: where a site's sources live: this computer, GitHub, or Google Drive.
- **Sources repository**: on GitHub, the repository with the site's pages, settings, drafts, images and history; public or private.
- **Pages repository**: the public repository holding only the published pages; the same as the sources repository for "Everything public"; for Drive sites, the repository made on first publish.
- **Publishing target**: where published pages are served from (today GitHub Pages); kept apart from the site place.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person with no accounts connected creates a site on this computer and opens it for editing in under 1 minute.
- **SC-002**: With the default GitHub choice, nothing but published pages is ever publicly readable: checked on a created and published test site, the sources repository is private and the public one contains only built pages.
- **SC-003**: Moving a site from this computer to GitHub keeps 100% of its history entries.
- **SC-004**: Moving each starter site from this computer to Google Drive gives published pages equal to the local build in 100% of pages, apart from Drive addresses.
- **SC-005**: No failed creation or move leaves a site in the list that cannot be opened; every repository made by a failed attempt is named to the person and reused by the retry.
- **SC-006**: In a check with someone new to SeedPage, the person can say, after reading the GitHub choice, what each of the two repositories holds.

## Assumptions

- Moving from Google Drive or from GitHub to this computer, and between GitHub and Drive, is out of scope; only the way out of "this computer" is covered.
- Changing an existing GitHub site from "Everything public" to "Private sources" is out of scope (a later feature can reuse the move to GitHub).
- Cloudflare Pages as a publishing target is a separate feature; both GitHub Pages and Cloudflare Pages will always be offered (owner requirement), which is why FR-009 keeps the target apart.
- A site on this computer is not backed up; the wizard says so (User Story 1).
- Repositories are always new: SeedPage does not write into a repository it did not create.
- The GitHub connection already used for GitHub sites is reused; it needs permission to create private repositories.
- The site trash and its keeping period are the existing ones.
