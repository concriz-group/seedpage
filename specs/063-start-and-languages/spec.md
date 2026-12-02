# Feature Specification: The start address that opens, every language asked for

**Feature Branch**: `063-start-and-languages`
**Created**: 2026-12-01
**Status**: Done

## Context

Two things met while making the SeedPage website (2026-12-01):

- `npm start` printed `http://author.localhost:<port>/`, which answers "Not found": the author
  interface lets a browser in only through its entry link, with a key. When no browser opens by
  itself, the printed address must be that link.
- The wizard offers every language under "Also in", but a language the starter is not written in
  (Spanish for Orbit) was dropped without a word. The main language already worked that way: a
  language the starter lacks takes its main language's content.

## User Scenarios & Testing

1. **Given** `npm start --no-open`, **Then** the printed address opens the list of sites.
2. **Given** a starter in English and Portuguese and "Also in" Spanish, **When** the site is made,
   **Then** it has Spanish pages and fragments (a copy of the main language's, to translate), its
   links staying in the Spanish folder, and Spanish in its other languages.

## Requirements

- **FR-001**: `start.js` prints the hub's entry address (texts in every locale say it lets this
  browser in).
- **FR-002**: `chooseLanguages` gives each other language the starter lacks a copy of the main
  language's pages, fragments, items, settings and collections, relinked into its folder (tested).
