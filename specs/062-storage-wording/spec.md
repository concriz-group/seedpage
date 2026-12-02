# Feature Specification: Texts true to where a site is kept

**Feature Branch**: `062-storage-wording`
**Created**: 2026-12-01
**Status**: Done

## Context

Making the SeedPage website, a GitHub site, showed texts written when every site was in Google
Drive (owner, 2026-12-01: "as descrições continuam dizendo como se houvesse Google Docs, o que é
mentira"): "Saving to Drive…", deleting "to the trash in Drive", the agents' note about "Google
Drive's version history", the agents' instructions ("Its pages live in Google Docs"). The AI
screen also turned agent access on without saying what that does.

## User Scenarios & Testing

### User Story 1: A site kept in files is never told about Drive (P1)

1. **Given** a folder or GitHub site, **When** a page, template or fragment is deleted, **Then**
   the confirmation names the site's trash folder (.trash) and its history, not Drive's trash.
2. **Given** any site, **When** something is saved or the site built, **Then** the progress says
   "Saving…", "Building the site…", naming no service.
3. **Given** an agent, **Then** its instructions, tool descriptions and refusals cover both kinds
   of site, and `get_site` says which (`storage`: `drive` or `files`).

### User Story 2: The AI screen says what turning agents on does (P1)

**Given** the agents section, **Then** before the switch it says: Turn on makes a key kept on this
computer; a program here given the key can read and change the sites as in the editor; nothing
outside the computer can use it; Turn off cuts every agent off.

## Requirements

- **FR-001**: `siteInfo` and `get_site` carry `storage` (`drive` or `files`).
- **FR-002**: `storageKey(key, storage)` picks a text's `.files` variant for a site kept in files
  (tested); the console uses it for the delete confirmations and the deleted note.
- **FR-003**: General progress texts name no service; agent texts cover both kinds of site.
- **FR-004**: `author.agents.what` in every locale, shown before the switch.
