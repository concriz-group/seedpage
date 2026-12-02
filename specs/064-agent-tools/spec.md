# Feature Specification: What an agent could not do on a site

**Feature Branch**: `064-agent-tools`
**Created**: 2026-12-01
**Status**: Done

## Context

Writing the SeedPage website through SeedPage's own agent tools (2026-12-01) hit four walls:
text between components could only be read; a menu's items could not be written (a list field
took no value); removing a run of text on a site kept in files removed only its first paragraph,
leaving the rest as a new text; and a fragment could not be made in another language
(`not_allowed`), from the tools or from the console.

## User Scenarios & Testing

1. **Given** a text between components, **When** an agent sends `update_text` with lines ("## "
   headings, "- " bullets), **Then** the text is written whole and `get_page` reads it back.
2. **Given** a menu, **When** an agent sends its items as `[{ text, href }]` (or words), **Then**
   the menu has them, and `get_page` shows them the same way.
3. **Given** a site kept in files, **When** a run of text with headings is removed, **Then** none of
   it is left.
4. **Given** a fragment in a language's folder, **When** it is translated to another language (tool
   `translate_page` with `fragment:<key>`, or "Create" in the fragment's details), **Then** a copy
   is made in that language's folder, the folder made when missing.

## Requirements

- **FR-001**: Tool `update_text` over the console's `text` write; text blocks no longer marked
  read-only; the refusal for a text sent to the component tools names `update_text`; the
  instructions say so.
- **FR-002**: A `list` field is read as and written from a list of `{ text, href }` or words.
- **FR-003**: `remove` on a files page takes a run of text whole (its named first paragraph and the
  unnamed ones after it).
- **FR-004**: `translatePage` on `fragment:<key>` copies the fragment and its settings into the
  other language's folder; `fragmentTranslations` (pure, tested) lists the languages for the
  fragment's details in the console.

## Not in this feature

An image inside a rich-text cell (a column) written by an agent or chosen in the editor: a Doc's
table cell takes an image only from a public address, and a site in files keeps it by name. A
separate feature; a teaser shows an image beside text meanwhile.
