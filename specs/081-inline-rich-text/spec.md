# Feature Specification: Inline rich text in the component dialog

**Feature Branch**: `main` (the project commits straight to main)

**Created**: 2026-12-03

**Status**: Implemented (2026-12-03)

**Input**: User description: "Real rich text in the component dialog. Today a rich text field is a plain textarea with whole-line marks (## heading, - bullet, [text](address) link, **bold**), so a sentence cannot mix styles: a bold word, an italic phrase or a link inside a sentence cannot be written from the author interface (only in the Google Doc on Drive sites). Replace it with a WYSIWYG rich text editor in the dialog: select words and apply bold, italic or a link (the link picks a page of the site with the same Choose page window, or takes a web, mailto or tel address; a page is kept as that page, not its address); paragraphs can be a heading (levels the field allows) or a bulleted list item; paste from other apps keeps only these styles. The value keeps runs inside each paragraph (text with bold, italic, link), stored for Drive, folder and Git sites the same way and written back to Google Docs as text runs, so the build (which already renders inline runs from Docs) shows them on the published page. Existing values with whole-line marks open unchanged. Keyboard: Ctrl/Cmd+B, Ctrl/Cmd+I, Ctrl/Cmd+K for a link. Every new label in en, pt-BR and es. Accessible (toolbar buttons with names, pressed state). Lighthouse stays 100 on published pages."

The owner asked for it on 2026-12-03: "any text that needs different styles in the same sentence; this field of the dialog should be rich text".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bold and italic words inside a sentence (Priority: P1)

An author opens a component whose field is rich text (a column, a card's text, a hero's text), selects two words in the middle of a sentence and makes them bold, and another phrase italic. After Done, the page shows the sentence with just those words styled.

**Why this priority**: It is the gap the owner named: today a sentence cannot mix styles at all from the author interface.

**Independent Test**: In the demo site, open the Columns dialog on the About page, make "ten years" bold inside the first paragraph, press Done; the canvas and the published page show only those two words in bold, and reopening the dialog shows them bold.

**Acceptance Scenarios**:

1. **Given** a rich text field with "We open from Monday to Friday", **When** the author selects "Monday to Friday" and presses the Bold button (or Ctrl/Cmd+B), **Then** only those words are bold in the field, and after Done on the page.
2. **Given** a field with a bold word, **When** the author places the cursor in it, **Then** the Bold button shows as pressed; pressing it again removes the bold.
3. **Given** a selection, **When** the author presses Italic (or Ctrl/Cmd+I), **Then** the words are italic in the field and on the page.

---

### User Story 2 - A link inside a sentence (Priority: P1)

An author selects "privacy policy" inside a sentence and turns it into a link to a page of the site, chosen in the same Choose a page window as link fields, or to a web, e-mail or telephone address.

**Why this priority**: Links inside text are as common as bold, and today they need a line of their own.

**Independent Test**: Select words, press Link (or Ctrl/Cmd+K), choose a page; after Done the published page has a link on just those words leading to the page; moving that page later keeps the link working.

**Acceptance Scenarios**:

1. **Given** a selection, **When** the author presses Link and chooses a page, **Then** the words link to that page, kept as that page, not its address.
2. **Given** a selection, **When** the author types https://example.com, mailto:hello@example.com or tel:+351210000000, **Then** the words link there.
3. **Given** the cursor in a linked phrase, **When** the author opens Link, **Then** the window shows where it goes and offers to change it or remove the link.
4. **Given** an address typed that is not a page, not https/http, not mailto and not tel, **Then** the link is refused with a message.

---

### User Story 3 - Headings and bulleted lists (Priority: P2)

An author turns a paragraph into a heading or into a bulleted list item from the editor's controls, without typing marks.

**Why this priority**: Already possible with marks today; the new editor must not lose it.

**Independent Test**: Make one paragraph a heading and three following ones a list; the page shows a heading and one list of three items.

**Acceptance Scenarios**:

1. **Given** a paragraph, **When** the author picks a heading level the field allows, **Then** the paragraph becomes that heading; picking Paragraph turns it back.
2. **Given** consecutive paragraphs, **When** the author makes them list items, **Then** the page shows one bulleted list.
3. **Given** a field that allows no headings (only text), **Then** the heading control is not offered.

---

### User Story 4 - Existing content and every kind of site (Priority: P1)

Content written before (whole-line marks, Doc text on Drive, folder and Git sites) opens in the new editor as it looks on the page, and is saved back without losing anything the author did not change.

**Why this priority**: Every existing site must keep working; nothing may be lost on save.

**Independent Test**: Open and save, unchanged, a rich text field of each starter site (folder) and of a Drive demo page; the stored content is unchanged and the built page is identical.

**Acceptance Scenarios**:

1. **Given** a paragraph stored as bold as a whole, a link as a whole, a heading or a bullet, **When** the dialog opens, **Then** it shows the same; Done without changes leaves the stored value unchanged.
2. **Given** a Drive site whose Doc text has bold, italic and links inside sentences, **When** the dialog opens, **Then** they show inside the sentences; after a change they are written back to the Doc as styled runs of text.
3. **Given** a folder or Git site, **When** a sentence with mixed styles is saved, **Then** the stored page keeps the styles in each paragraph and the build shows them.

---

### User Story 5 - Pasting from other apps (Priority: P3)

An author pastes text copied from a web page, a word processor or an e-mail. Only paragraphs, headings, bullets, bold, italic and links survive; colours, fonts, sizes, tables and images are dropped.

**Why this priority**: Pasting is common and must not bring foreign styles into the site.

**Independent Test**: Paste a fragment from a styled web page; the field keeps its words, bold, italic and links and nothing else.

**Acceptance Scenarios**:

1. **Given** clipboard content with colours, fonts and a table, **When** pasted, **Then** only text, paragraphs, headings the field allows, bullets, bold, italic and links remain.
2. **Given** a pasted link with an unsafe address (javascript:), **Then** the link is dropped and its words kept.

---

### Edge Cases

- A selection crossing two paragraphs made bold: each paragraph keeps its own styled part.
- Bold applied to part of a link: the link stays one link, part of it bold.
- An empty field: Done stores an empty value, as today.
- A rich text field split into a title and a text (cards, columns): the title stays a plain line; the text below is the rich editor.
- A list field (one item a line, each a link): unchanged by this feature.
- Very long text (a few thousand words): typing stays responsive.
- Keyboard only: every control is reachable with Tab and named for screen readers.
- A paragraph whose link points to a page that no longer exists: shown as a link to its last address, and the editor's existing warning for links to missing pages applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The component dialog MUST show every rich text field as an editor where the text appears styled as it will look (bold, italic, links, headings, bullets), not as marks.
- **FR-002**: The editor MUST let the author apply and remove bold and italic on any selection, with buttons and with Ctrl/Cmd+B and Ctrl/Cmd+I; buttons MUST show whether the style is on where the cursor is.
- **FR-003**: The editor MUST let the author link any selection to a page of the site (chosen in the existing Choose a page window), or to an http(s), mailto or tel address, and edit or remove an existing link; Ctrl/Cmd+K MUST open it.
- **FR-004**: A link to a page of the site MUST be kept as that page, so that it still leads to the page after it moves.
- **FR-005**: The editor MUST let the author make a paragraph a heading of a level the field allows, a bulleted list item, or a plain paragraph.
- **FR-006**: A paragraph's value MUST keep its styled parts in order (text with bold, italic and link), in addition to what a paragraph keeps today (heading level, bullet).
- **FR-007**: Values stored before this feature MUST open as they show on the page, and Done without changes MUST leave them unchanged.
- **FR-008**: On Drive sites, saving MUST write the styled parts to the Google Doc as styled text; on folder and Git sites, the same value MUST be stored in the page file. Reading either back MUST give the same value.
- **FR-009**: The build MUST render the styled parts of a paragraph on folder and Git sites as it already does for Doc text (strong, em, a), with the same link rules (rel by site rules, safe schemes only).
- **FR-010**: Paste MUST keep only paragraphs, allowed headings, bullets, bold, italic and links with safe addresses, and drop everything else.
- **FR-011**: Every new label, button name and message MUST exist in en, pt-BR and es.
- **FR-012**: The editor's controls MUST be usable with the keyboard alone and have accessible names and pressed states.
- **FR-013**: Plain text fields, list fields, code fields and the title part of a title-and-text field MUST stay as they are.
- **FR-014**: The text between components on Drive pages (the Edit text dialog) MUST use the same editor.

### Key Entities

- **Paragraph value**: one paragraph of a rich text field: its kind (paragraph, heading of a level, list item) and its styled parts in order.
- **Styled part (run)**: a piece of text with bold, italic and an optional link (a page of the site or an address).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An author can make two words of a sentence bold and link a third phrase to a page in under 30 seconds, without typing any mark.
- **SC-002**: Opening and saving unchanged every rich text field of every starter site leaves 100% of the stored content and built pages identical.
- **SC-003**: A sentence with bold, italic and a link written in the dialog shows the same on the published page on folder, Git and Drive sites.
- **SC-004**: Pasting styled content from a web page keeps no colour, font, size, table or image in the stored value.
- **SC-005**: Published pages keep Lighthouse 100 in all four categories; the author interface's dialog passes an automated accessibility check with no violations.

## Assumptions

- Underline, strikethrough, colours, fonts, alignment, numbered lists, nested lists, tables and images inside text are out of scope; the theme decides how text looks.
- A heading level the field allows follows the component's field definition; a field with no heading levels offers none.
- The editor is Tiptap (MIT, on ProseMirror), the owner's choice on 2026-12-03: one bundle served only to the author interface (`author/tiptap.js`, built from pinned development dependencies and kept in the repository so `npm start` needs no build step); published pages get no editor code.
- The build already turns Doc text runs into strong, em and a; folder and Git pages need the same for the stored parts.
- The page chooser, link rules (nofollow/sponsored by site settings) and the missing-link warning are reused as they are.
