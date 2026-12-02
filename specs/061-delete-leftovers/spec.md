# Feature Specification: Delete what a site no longer uses

**Feature Branch**: `061-delete-leftovers`
**Created**: 2026-12-01
**Status**: Done

## Context

Cleaning the SeedPage website after it was made from the product starter (2026-12-01) found three
things the author interface could not remove: a page whose pages were all deleted ("it has pages
inside"), a file of the assets, and a data collection.

## User Scenarios & Testing

### User Story 1: A page left empty is deleted (P1)

**Given** a page whose pages were all deleted, **When** it is deleted, **Then** it goes, like any
page. Cause: the check for pages inside counted the page itself (compared as objects from two lists).

### User Story 2: A file of the assets is deleted (P1)

**Given** a file selected in the assets list, **When** Delete is pressed and confirmed, **Then** it
goes to the trash and leaves the site; a page still showing it warns at the build.

### User Story 3: A collection is deleted in every language (P1)

**Given** a collection open in Data, **When** "Delete the collection" is confirmed, **Then** it goes
to the trash in every language of the site.

## Requirements

- **FR-001**: The pages-inside check compares pages by path.
- **FR-002**: `deleteAsset(site, { path })` and the route `asset-delete`; the assets list's selection
  bar has Delete, with a confirmation.
- **FR-003**: `deleteCollection(site, { key })` and the route `collection-delete`; Data has
  "Delete the collection", with a confirmation.
- **FR-004**: Texts in every locale.
