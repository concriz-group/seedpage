# Feature Specification: Publish from the console

**Feature**: 033-console-publish · **Created**: 2026-11-21 · **Status**: Draft

## Why

The local CMS (`npm run cms`) edits a site in Drive, but the only way to put the changes
online was "Publish again" in the list of sites (or the Chrome extension). A person who
edits in the console must be able to publish from where they edit; without it the CMS
does not make sense.

## User Scenarios & Testing

### User Story 1 - Publish what I edited (P1)

A person edits pages in the console or the page editor and presses **Publish** in the top
bar. The CMS builds the site from Drive and puts it on the person's GitHub Pages, showing
each step as it happens, then the address of the live site.

**Acceptance**:
1. Given a site published before, when the person presses Publish, then the same
   repository is updated and the panel ends with a link to the live site.
2. Given a site never published, when the person presses Publish, then the panel first
   says what will happen (a new repository in their GitHub, a github.io address that
   becomes the site's address) and publishes only after they confirm.
3. Given no GitHub sign-in on this computer, when publishing, then the panel shows the
   code to type on GitHub's page (which opens) and goes on once they do.
4. Given a failure (GitHub refused, Pages failed, no Google sign-in), then the panel says
   so in plain words and the site stays as it was online.
5. Given a publish under way for a site, a second press (another tab) is refused as busy.

## Requirements

- **FR-001** A Publish button in the top bar of the console and of the page editor.
- **FR-002** The state of the site: its live address, or "not published yet".
- **FR-003** Publishing reuses the list of sites' path (build from Drive with the
  person's sign-in, GitHub Pages under the person's account); the site's repository and
  address are remembered for the next time.
- **FR-004** Progress streams step by step; the GitHub code shows in the panel.
- **FR-005** One publish at a time per site.
- **FR-006** Only the console's own page may publish (same Origin rule as other writes).
- **FR-007** Every text in every locale.

## Out of scope

Cloudflare Pages (a later target), publishing one page alone, scheduled publishing,
team permissions to publish (the publishing service's HTTP API).

## Success Criteria

- **SC-001** A person publishes changes without leaving the console, in one press for a
  site published before and two (confirm) the first time.
