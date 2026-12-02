# Feature Specification: Translate SeedPage page

**Feature Branch**: `055-translate-page`
**Created**: 2026-11-27
**Status**: Implemented

## Problem

The wizard offers only the languages SeedPage speaks (053). The owner asked that it show a
new language can be added, and for a page to translate SeedPage row by row, like AEM's
dictionary translator: the existing languages read-only beside an input per row.

## User Scenarios

1. **Find the way** (P1): under the languages in the wizard, "Don't see your language?
   Translate SeedPage into it" opens the page.
2. **Translate** (P1): pick a new language by its code (or a shipped one to review); each
   row shows the key, English and the other shipped languages, and an input; typing saves a
   draft in SeedPage home; filters by part, text, missing, problems; progress shown.
3. **Use and share** (P2): a complete translation without problems is installed into this
   copy's `locales/` (offered after a restart); the file can be downloaded at any time;
   `docs/translating.md` explains how to send it to the project.

## Requirements

- **FR-001**: Rows follow English's keys; a plural gives a row per form of the language's
  plural rules plus English's; forms English lacks and the config words are optional.
- **FR-002**: A text whose `{placeholders}` differ from English's is a problem.
- **FR-003**: Install refuses while a required row is empty or a problem remains.
- **FR-004**: Writes (save, install) only from the page's own origin; English and malformed
  codes are refused.
- **FR-005**: The interface's language menu lists the shipped languages from the catalogs
  (Spanish was missing).
- **FR-006**: Shipped catalogs round-trip through the page unchanged.
