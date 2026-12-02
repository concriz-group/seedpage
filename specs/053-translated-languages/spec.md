# Feature Specification: Only translated languages

**Feature Branch**: `053-translated-languages`
**Created**: 2026-11-26
**Status**: Implemented

## Problem

The wizard offered 28 languages and free language codes, while SeedPage was translated
into English and Portuguese only: a site in German got English texts for its visitors
(menu, search, buttons). Two variants of one language looked the same ("中文" twice,
"Português" twice). The owner's own site needs Spanish.

## Requirements

- **FR-001**: The wizard offers exactly the languages with a shipped catalog, English first.
- **FR-002**: A language not offered is refused on preview and create (`invalid_language`).
- **FR-003**: The free "Other…" language and "codes separated by commas" fields are removed.
- **FR-004**: Two offered variants of one language are named with their region.
- **FR-005**: Spanish (`es`) ships, complete, with the same keys and placeholders as English.

## Success Criteria

- Every language a person can pick has its texts for visitors in that language.
- No two choices in the list read the same.

## Out of scope

- The site settings still take language tags as text; restricting them is a follow-up.
