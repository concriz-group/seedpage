# Feature 070: steps component

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): how-to pages need
numbered steps, each with what to do and an optional screenshot.

## User story

A documentation author writes a procedure as a `steps` table: one row per step, the
step's title, what to do (rich text) and an image. Visitors see an ordered list with
large numbers; screen readers hear a list of n items.

## Requirements

- FR-001 Rows in order: title (required), text (rich text), image (optional).
- FR-002 Markup `<ol class="steps">`, `steps__step`, `steps__title`, `steps__text`,
  `steps__image` (a figure); numbers drawn by CSS counters, so the list stays an `<ol>`.
- FR-003 A row without a title is left out and raises `untitled_step` with its number.
- FR-004 No rows with a title: nothing rendered.
- FR-005 Editor entry (group lists, items form), name and purpose in every locale.
