# Feature Specification: Where a site is published, chosen in one place

**Feature Branch**: `060-publish-destination`
**Created**: 2026-12-01
**Status**: Done

## Context

Feature 058 offered GitHub Pages and Cloudflare Pages on the wizard's last step, beside "Edit the
site", "See the preview" and "Put it online". The owner found it confusing (2026-12-01): the
choice sat among buttons that do other things, nothing said it was kept, and no other screen
showed or changed where a site is published (the editor's Publish panel had it, hidden).

## User Scenarios & Testing

### User Story 1: Choose the host as part of putting the site online (P1)

On "Your site is ready" the person sees only what to do next. "Put it online" opens its own
step: where the site is published (both hosts, one sentence each, what publishing makes), then
"Publish now". Cloudflare asks for its token after that step, and "Back" there returns to it.

**Acceptance Scenarios**:

1. **Given** a site just created, **When** the ready step shows, **Then** it has no host choice.
2. **Given** "Put it online", **Then** the host step shows with GitHub Pages chosen and what it
   makes; choosing Cloudflare Pages says what that makes instead.
3. **Given** the token step, **When** the person presses Back, **Then** the host step shows again.

### User Story 2: See and change where a site is published in its settings (P1)

The site settings have a "Publishing" group: where the site is published and its address, or
that it is not online yet; a button to choose or change where it is published, which opens the
Publish panel on the host choice; and, when a Cloudflare token is kept, a button to forget it.

**Acceptance Scenarios**:

1. **Given** a site never published, **Then** the group says it is not online yet and offers
   "Choose where to publish".
2. **Given** a site on GitHub Pages, **Then** it says "Published on GitHub Pages at <address>"
   and offers "Change where it is published".
3. **Given** a kept Cloudflare token, **Then** "Forget the Cloudflare token" is there.

## Requirements

- **FR-001**: The wizard's ready step has no host choice; a host step comes between it and the
  token step or the publish job.
- **FR-002**: The settings show the publishing state and open the Publish panel's host choice.
- **FR-003**: A pure rule gives the publishing line from the publish state (tested).
- **FR-004**: Texts in every locale.

## Success Criteria

- **SC-001**: The host is chosen only where publishing starts, and the settings always show it.
