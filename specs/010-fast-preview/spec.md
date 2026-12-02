# Feature Specification: Fast Preview and Publish by Promotion

**Feature Branch**: `010-fast-preview`

**Created**: 2026-10-12

**Status**: Draft

**Input**: User description: "The preview takes too long and Publish builds everything again
from Drive. Publish should promote what was previewed, as the governance principle 'build
once, promote' requires. The preview should not need a separate local server or a git
branch, and it should refresh by itself when a Doc changes, like a watcher. Builds should
read Drive faster."

## Context (measured on Senda, 2026-10-11)

| Step | Time | Why |
|---|---|---|
| Reading the folder structure | 4.4 s | 11 Drive calls, one after the other |
| Full build, without images | 21 s | 24 Docs fetched one at a time |
| A build with no change | 4.2 s | it still lists every folder |
| Cloning and pushing the target branch | a few seconds | on every Preview and Publish |
| Publish | 47 s | `main` had its own build state, so everything was rebuilt with images |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish puts live exactly what was previewed (Priority: P1)

An editor looks at the preview and presses Publish. Publishing sends the release behind
that preview to the live site without reading Drive again. The toolbar says which preview
is being published (when it was built and from whose change). With the automatic preview
of Story 3, the preview is always the latest Drive content, and Publish publishes exactly
what the preview shows at that moment.

**Why this priority**: it is the governance principle "build once, promote"
(`docs/design/governance.md`), which the current code breaks. It also makes Publish take
seconds instead of a full build.

**Independent Test**: preview Senda, edit a Doc without previewing, then publish. The live
site has the previewed content, not the later edit, and the Publish reads nothing from
Drive.

**Acceptance Scenarios**:

1. **Given** a preview built at 10:00 and a Doc edited at 10:03 while previews are paused
   (for example the change is still being saved), **When** the editor publishes at 10:05,
   **Then** the live site shows the 10:00 preview, and Drive is not read.
2. **Given** a site never previewed since the service started, **When** the editor
   publishes, **Then** a preview is built first and that same release is published (one
   build).
3. **Given** a preview and its release, **When** they are compared, **Then** they differ
   only in what a preview must change: closed to search engines (`noindex`, `robots.txt`)
   and no sitemap. Every link, asset and absolute address is the same.
4. **Given** a publish, **When** it ends, **Then** the history records the release that
   went live, with the person who previewed it and the person who published it.

---

### User Story 2 - The preview opens at once, without a local server or git (Priority: P1)

The build service keeps the latest preview of each site and serves it at a preview address.
Pressing Preview builds into the service and opens the page there. No git branch, no
`serve-branch` process, no push.

**Why this priority**: today seeing a preview needs a second local process and a round
trip to GitHub. Previews of client sites must also never sit on a public branch.

**Independent Test**: with only the build service running, press Preview on a Senda Doc
and open the page. It shows the change, with every style, image and link working under the
preview address.

**Acceptance Scenarios**:

1. **Given** the service alone, **When** an editor presses Preview, **Then** the page opens
   from the service with the change, and no git branch is written.
2. **Given** a preview address, **When** a search engine or a person without the address
   reaches it, **Then** the pages say `noindex`, and the address cannot be guessed from the
   site's name.
3. **Given** the service restarts, **When** the next preview is built, **Then** it is
   incremental from the state kept on disk.

---

### User Story 3 - The preview follows Drive by itself (Priority: P2)

While the service runs, it notices changes to a site's files in Drive within a few seconds
and rebuilds the affected pages of its preview. An editor edits a Doc, waits a moment and
reloads the preview page to see the change, without pressing anything.

**Why this priority**: it removes the "press Preview and wait" step from everyday editing.
The Preview button stays for an immediate rebuild.

**Independent Test**: with the preview of a page open, edit its Doc. Within 15 seconds of
Docs saving, reloading the page shows the edit, and no other page was rebuilt.

**Acceptance Scenarios**:

1. **Given** a Doc of the site is edited, **When** Drive reports the change, **Then** the
   preview rebuilds only the pages that depend on it.
2. **Given** nothing changed, **When** the service checks Drive, **Then** it makes one
   light call per check and builds nothing.
3. **Given** a change to a file outside the site, **When** it is reported, **Then** it is
   ignored.

---

### User Story 4 - Builds read Drive in parallel (Priority: P2)

Folder listings and Doc downloads run several at a time instead of one after the other,
within Google's limits.

**Independent Test**: a full build of Senda without images takes under 8 seconds, and a
build with nothing changed takes under 2 seconds.

### Edge Cases

- **Two Publish presses on different previews**: the second waits in the site's queue and
  publishes its own release. A release is never mixed with another.
- **The preview fails** (a Drive error): the previous preview and release stay, and Publish
  keeps offering the last good one.
- **Theme or `site.config` changed**: the change rebuilds everything, as today.
- **Drive change reports arrive in bursts** while someone types: changes are grouped
  (debounced), so typing a paragraph triggers one rebuild, not dozens.
- **Images**: the preview processes images like the release, so the release has nothing
  left to process.
- **The live target is the same git branch as today** (`main`, `docs/`). Hosts and the
  git layout of feature 007 are unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A preview build MUST produce the release for the live target, and the preview
  MUST be that release with the preview stamp: `noindex` on every page, a closed
  `robots.txt`, no sitemap. Nothing else differs.
- **FR-002**: Publish MUST send the latest successful release of the site to the live
  target without reading Drive. If the service has no release for the site, Publish MUST
  build a preview first and publish that release.
- **FR-003**: The history MUST record, for each publish, the release published, who
  previewed it and when, and who published it.
- **FR-004**: The service MUST serve each site's latest preview from an address that
  includes a per-site key that cannot be guessed, with the site's own paths (base path
  included) working as they will live. The toolbar's "open page" MUST point there.
- **FR-005**: Preview builds MUST NOT write to git. The `preview` git target becomes
  optional and unused by the toolbar.
- **FR-006**: The service MUST keep each site's preview, release and build state on disk, so
  a restart keeps the latest preview and builds incrementally.
- **FR-007**: The service MUST detect changes to a site's Drive files by checking Drive's
  change list on a short interval (default 10 s), group bursts, and rebuild the preview of
  affected pages only.
- **FR-008**: Discovery and Doc and Sheet reads MUST run with bounded concurrency (default
  6 at a time), and retry with backoff when Google answers "rate limited".
- **FR-009**: New texts (toolbar, history, errors) MUST be in every catalog language.

### Key Entities

- **Preview**: the latest pages of a site as editors see them, with the preview stamp;
  served by the service.
- **Release**: the live pages built from the same Drive snapshot as a preview; immutable
  once built; what Publish sends.
- **Change cursor**: where the service is in Drive's change list for its builder account.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Publish takes under 10 seconds for Senda and reads nothing from Drive.
- **SC-002**: Preview of a one-Doc change is viewable under 5 seconds after pressing the
  button (without new images).
- **SC-003**: Without pressing anything, an edit shows in the preview within 15 seconds of
  Docs saving it.
- **SC-004**: Seeing a preview needs one process, the build service.
- **SC-005**: A full build of Senda without images takes under 8 seconds.

## Assumptions

- **Single service instance**, as today (`docs/deploy-cloud-run.md`). Previews and releases
  live on the service's disk; a cloud deploy needs a persistent volume or a storage
  bucket, which is a deploy concern.
- **Preview access**: the unguessable key keeps previews out of search and casual
  discovery. Real sign-in in front of previews (Cloudflare Access or similar) is a hosting
  decision recorded in `docs/design/distribution.md`, not part of this feature.
- **Change detection by polling**: Drive push notifications need a public webhook address;
  polling the change list works locally and in the cloud alike. The builder account sees
  changes to every file shared with it, and the service keeps those of its sites.
- **Auto-reload in the browser** (the page refreshing itself) is out of scope; the editor
  reloads.
- The CLI (`build-site`, `build-all`, `watch`) keeps its current behavior.
