# Feature Specification: Manual Publishing from a Browser Toolbar

**Feature Branch**: `006-manual-publishing`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "Manual publishing through a Chrome extension (Sidekick-style).
Editors install a browser extension that shows a small floating toolbar on the site's Docs and
Sheets and on its preview and live pages. Buttons: Preview, Publish, Open in Drive / Open page.
Builds run only when someone presses a button. A small build service authenticates the editor
with Google sign-in, checks access to the site folder, runs the incremental build and publishes
to the site's host. One build per site at a time. Requests and results are recorded as the seed
of the audit trail. Out of scope: review workflow, rollback UI, per-page releases, store
publication, Docs add-on."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preview a change from the Doc (Priority: P1)

An editor changes an article in Google Docs and wants to see it as visitors would, before
anyone else does. On the Doc there is a small CMS toolbar. They press **Preview**. The toolbar
shows that the site is being built, then opens the article's preview page, which search
engines are told not to index.

**Why this priority**: it replaces "ask a developer to run the build" with one click, and it
is safe: nothing reaches the public site.

**Independent Test**: edit a Doc of the sample site, press Preview, and see the change on the
preview page of that same article within the target time; the live site is unchanged.

**Acceptance Scenarios**:

1. **Given** an editor with access to the site folder is on a page Doc, **When** they press
   Preview, **Then** the toolbar shows progress, and on success shows and opens the preview
   address of that page.
2. **Given** nothing changed since the last preview, **When** the editor presses Preview,
   **Then** the result comes back quickly, says nothing changed, and still links to the page.
3. **Given** the build produced warnings (a broken link, a missing image), **When** it
   finishes, **Then** the toolbar lists them in the editor's language, each with a link to
   the Doc to fix.
4. **Given** a Doc that belongs to no configured site, **When** it opens, **Then** no toolbar
   appears.

---

### User Story 2 - Publish to the live site (Priority: P1)

When the editor is happy with the preview, they press **Publish**. The site is built for the
live address and sent to the site's host. The toolbar confirms with the live link.

**Why this priority**: publishing is the purpose; with Preview it covers the whole manual
loop and makes continuous polling unnecessary.

**Independent Test**: press Publish on a changed Doc and see the change on the live address;
press it again without changes and see "nothing changed".

**Acceptance Scenarios**:

1. **Given** an editor allowed to publish, **When** they press Publish and confirm, **Then**
   the live site is updated and the toolbar shows the live page link.
2. **Given** a build with errors that stop the build (for example an invalid theme), **When**
   Publish runs, **Then** nothing is published, the live site keeps its previous version, and
   the toolbar shows the error in the editor's language.
3. **Given** the host rejects the upload, **When** Publish runs, **Then** the toolbar reports
   the failure and the live site keeps its previous version.

---

### User Story 3 - Only allowed people, one build at a time (Priority: P1)

Only people who can access the site's Drive folder can preview, and only people who can edit it
can publish. If two people press at the same time, the site is built once.

**Why this priority**: publishing changes a public website; it must never be possible for an
outsider, and concurrent builds must not corrupt the output.

**Independent Test**: try Preview and Publish with an account without access (refused), with
read-only access (Preview only), and press Publish from two accounts at once (one build, both
see its result).

**Acceptance Scenarios**:

1. **Given** a Google account without access to the site folder, **When** it calls Preview or
   Publish, **Then** the request is refused and nothing is built.
2. **Given** an account with view-only access, **When** it opens a site Doc, **Then** Publish
   is not offered, and calling it anyway is refused.
3. **Given** a build of the site is running, **When** another Preview or Publish of the same
   kind arrives, **Then** it waits for that build and receives its result; a different kind
   (Preview during Publish) is queued and runs right after.
4. **Given** a sign-in that is expired or for another application, **When** a request
   arrives, **Then** it is refused.

---

### User Story 4 - Jump between the Doc and the page (Priority: P2)

On a Doc, **Open page** opens its live or preview page. On a live or preview page, the toolbar
shows **Open in Drive**, which opens the Doc that produces that page, and the Preview and
Publish buttons for it.

**Why this priority**: editors find content from the website as often as from Drive.

**Independent Test**: from a live article press Open in Drive and land on its Doc; from the
Doc press Open page and land on the article.

**Acceptance Scenarios**:

1. **Given** a page Doc, **When** the editor presses Open page, **Then** its page opens (live
   if published, otherwise preview).
2. **Given** a live or preview page of a configured site, **When** the toolbar loads, **Then**
   Open in Drive opens the Doc of that page.
3. **Given** a fragment, template or the site configuration (not a page), **When** opened,
   **Then** the toolbar offers Preview and Publish of the site but no Open page.

---

### User Story 5 - Who published what (Priority: P2)

Every Preview and Publish is recorded: who asked, when, which site and kind, which build
answered, how long it took, the outcome and how many warnings. A site owner can read the
recent history.

**Why this priority**: it answers "who published this?" today and is the first piece of the
audit trail planned in governance.

**Independent Test**: publish twice from two accounts and read both entries, with the right
people, times and outcomes.

**Acceptance Scenarios**:

1. **Given** any request (accepted, refused or failed), **When** it ends, **Then** an entry
   records it; refused requests record the reason, not the token.
2. **Given** a site owner, **When** they ask for the history, **Then** they see the latest
   entries newest first.

---

### Edge Cases

- The editor is signed in to several Google accounts: the toolbar shows which account it
  uses and lets the editor switch.
- The Doc was moved out of the site folder or into another site: the toolbar follows the
  current folder.
- A build takes longer than the toolbar can wait: the toolbar keeps showing progress and
  reports the result when it ends, even after a page reload.
- The build service is unreachable: the toolbar says so and offers to retry; nothing is
  half-published.
- A Doc in a subfolder that maps to a page path with a different name (`index` Docs): the
  page link uses the same path rules as the build.
- Unsaved typing in the Doc: Preview uses what Drive has saved; the toolbar tells the editor
  that the last seconds of typing may be missing if the Doc shows "saving".
- Many presses in a short time by one person: extra presses join the running build instead of
  starting new ones.

## Requirements *(mandatory)*

### Functional Requirements

**Toolbar**

- **FR-001**: The toolbar MUST appear on Google Docs and Sheets that belong to a configured
  site, and on that site's preview and live pages; it MUST NOT appear elsewhere.
- **FR-002**: The toolbar MUST find the site of a Drive file by its folder ancestry, and the
  page path with the same rules the build uses.
- **FR-003**: The toolbar MUST offer Preview, Publish (only when allowed), Open page (only for
  page Docs) and Open in Drive (only on site pages).
- **FR-004**: Publish MUST ask for confirmation before starting.
- **FR-005**: The toolbar MUST show progress, then the outcome: the page link, "nothing
  changed", the warnings (each with a link to the Doc to fix), or the error.
- **FR-006**: All toolbar texts, warnings and errors MUST come from the locale catalogs (en,
  pt-BR) in the browser's language, falling back to English.
- **FR-007**: The toolbar MUST be usable with the keyboard and announce progress and results
  to screen readers.

**Build service**

- **FR-008**: The service MUST accept Preview and Publish requests for a site and run the
  existing incremental build; Preview goes to the site's preview target with indexing
  disabled, Publish to the live target.
- **FR-009**: The service MUST identify the caller from their Google sign-in and refuse
  missing, expired or foreign sign-ins.
- **FR-010**: The service MUST allow Preview only to accounts that can access the site folder,
  and Publish only to accounts that can edit it.
- **FR-011**: The service MUST run at most one build per site and target at a time; equal
  concurrent requests share the running build's result, others queue.
- **FR-012**: A failed build or upload MUST leave the target's previous version intact.
- **FR-013**: The service MUST be callable the same way by future triggers (polling, Drive
  push), so they reuse it without a second build path.
- **FR-014**: The service MUST record every request with requester, time, site, kind, build
  identifier, duration, outcome and warning count, and give site owners the recent history.

**Security**

- **FR-015**: The extension MUST hold no secrets and request only the permissions needed to
  read the editor's identity and the site files' locations.
- **FR-016**: The service MUST read Drive with the site's read-only builder identity, never
  with the editor's credentials, and MUST NOT log tokens.
- **FR-017**: The service MUST only accept requests from the extension and the configured site
  origins.

### Key Entities

- **Site entry**: a site the toolbar knows: name, root folder, preview address, live address,
  and its build service.
- **Publish request**: kind (preview or publish), site, requester, time, optional page path.
- **Build result**: build identifier, target, outcome (published, unchanged, failed), pages
  built, warnings with their Docs, duration.
- **History entry**: a request joined with its result, kept for the site's history.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor sees a one-page change on the preview within 1 minute of pressing
  Preview on a site the size of the sample (13 pages).
- **SC-002**: An editor with no training can preview and publish a change on the first try,
  with no command line.
- **SC-003**: No build runs and no cost is incurred while nobody presses a button.
- **SC-004**: 100% of requests from accounts without access are refused, and 100% of
  requests are recorded.
- **SC-005**: Two simultaneous Publish presses on one site produce exactly one build.
- **SC-006**: After a failed Publish, the live site is byte-for-byte the previous version.

## Assumptions

- Sites are listed in configuration (the existing multi-site file), each with preview and live
  targets; the preview target is a separate address on the same host type.
- Editors use Chrome or another Chromium browser; the extension is loaded unpacked or
  distributed privately at first.
- Permissions come from Drive sharing until the governance roles exist: access means Preview,
  edit means Publish.
- The build service runs in the project's Google Cloud project with the existing builder
  service account; hosting and cost decisions recorded in `docs/design/distribution.md` still
  apply.
- The history keeps at least the last 90 days per site.
- The search box and other site features are unaffected; this feature only changes how builds
  are started.
