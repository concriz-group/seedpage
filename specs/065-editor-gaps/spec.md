# Feature Specification: The editor shows what a text is, and sees changes made elsewhere

**Feature Branch**: `065-editor-gaps`
**Created**: 2026-12-01
**Status**: Done

## Context

Making the SeedPage website (2026-12-01) in the editor:

- A text's box showed bare lines and gave each line back the look of the line at its place:
  headings could not be seen or made, and changing lines moved headings around.
- A menu's items, in the same kind of box, kept each link by its place: retyping the items gave
  "Open source" the deleted Pricing page's link, and the item vanished.
- After an agent changed the site (in another window), the editor's lists still showed the old site
  until reloaded by hand.
- A table of contents listed only headings written in text, not title components.

## User Scenarios & Testing

1. **Given** a text with headings, bullets, bold lines and links, **When** its box opens, **Then** it
   shows "## ", "- ", **…** and [text](address), a page by its address; written back the same, the
   text is unchanged; a line typed "## X" is a heading.
2. **Given** a menu, **When** its items are retyped in another order or with a new page by its
   address, **Then** each item links where its line says.
3. **Given** an agent's change while the editor is open, **When** the editor's window is in front
   again, **Then** its lists show the change.
4. **Given** a table of contents and title components of level 2 (3 in the deep variant), **Then**
   they are listed and linked to their anchors.

## Requirements

- **FR-001**: `markedText`, `markedParagraphs`, `hrefFor` (pure, tested) used by the editor for
  rich text and list fields and the text under a title; a hint says the marks.
- **FR-002**: The service counts each site's changes (`GET /seedpage/api/version`); the console reads
  the site again on focus when the count moved.
- **FR-003**: `resolveToc` anchors title components; the title renders its `id` when it has one.
