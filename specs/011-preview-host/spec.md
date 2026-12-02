# Feature Specification: Previews at the Root of Their Own Address

**Feature Branch**: `011-preview-host`

**Created**: 2026-10-12

**Status**: Draft

**Input**: User feedback on feature 010:
- the preview shows `/senda-site/` although the site is called `senda`;
- the rendered site should have a context of its own, ideally its root;
- "Sign in to publish" is wrong: one signs in to the CMS to work as an author.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each site's preview has its own address, with the site at its root (Priority: P1)

The preview of site `senda` opens at `http://senda.localhost:8787/` on this machine, or
`https://senda.<preview domain>/` in the cloud. Every page, image, stylesheet and script is
under that root, as on a site with its own domain. The CMS keeps its own address.

**Why this priority**: a site's pages mixed with the CMS's paths are confusing. A
subfolder taken from the live host (`/senda-site/`) means nothing to an editor. A separate
origin also isolates the site's scripts from the CMS.

**Independent Test**: press Preview on a Senda Doc. The page opens at
`http://senda.localhost:8787/magazine/…`, and no request leaves that root.

**Acceptance Scenarios**:

1. **Given** a site published under a subfolder (GitHub Pages project site), **When** its
   preview opens, **Then** its paths start at `/`, with no subfolder.
2. **Given** the same release, **When** it is published, **Then** the live files carry the
   live subfolder exactly as before (feature 007), and Drive is not read.
3. **Given** two sites, **When** both previews are open in one browser, **Then** each works
   at its own address.
4. **Given** a browser without the site's preview key, **When** it opens the preview
   address, **Then** it gets "not found".

---

### User Story 2 - "Sign in to the CMS" (Priority: P2)

Signed out in a Doc, the toolbar offers "Sign in to the CMS", because signing in is what
gives the editor the author tools (preview, components, publish).

### Edge Cases

- **A site whose name is not a valid host label**: site names are already lowercase
  letters, digits and hyphens (sites file rule), which are valid labels.
- **Cloud**: a wildcard name and certificate for `*.<preview domain>` is a deploy concern
  (`docs/design/distribution.md` §6).
- **Old previews** in the workspace (built with the live subfolder): the next preview
  build rebuilds fully, because the base path is part of the build stamp.

## Requirements *(mandatory)*

- **FR-001**: The service MUST keep a release with site paths (no base path). The live
  base path MUST be applied when publishing, by the same rewrite as feature 007.
- **FR-002**: The service MUST serve a site's preview at the address built from the
  setting `CMS_PREVIEW_URL` (default `http://{site}.localhost:<PORT>`), at its root.
- **FR-003**: Opening a preview MUST go through `/.cms/enter?key=…&to=…` on the preview
  address. It sets an HttpOnly cookie for that address only and redirects. Requests
  without the right cookie get 404.
- **FR-004**: The toolbar's sign-in button MUST say "Sign in to the CMS" in every catalog
  language.

## Success Criteria *(mandatory)*

- **SC-001**: A Senda preview page and all its references load from
  `http://senda.localhost:8787/`, with zero requests elsewhere.
- **SC-002**: The live site published after this change is identical to the one published
  before it, for the same content.

## Assumptions

- The CLI (`build-site`) keeps applying the base path itself.
- `/.cms/` is reserved on preview addresses. Site paths never start with a dot, because
  slugs drop dots.
