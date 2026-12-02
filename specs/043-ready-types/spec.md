# Feature Specification: Content types ready to use

**Feature Branch**: `043-ready-types`
**Created**: 2026-11-24
**Status**: Implemented
**Input**: The owner found the flow of 042 strange: a collection turned into a type gave
empty pages, and only one language. Asked to fix it in the way OpenText WEM and Adobe AEM
work.

## Analogies

- WEM: a content type comes with a presentation that shows its attributes; AEM: the
  content fragment component shows every element of a fragment. Here: a new type gets a
  template of its own that shows its fields, changed later in the template editor.
- AEM and WEM keep one item per language at the same place (language copies). Here: the
  same collection in each language is converted at once, the row at the same place being
  the item's translation (same name, linked as translations).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A new type's pages are ready (P1)

New type (or a collection turned into one) with "Its own template (shows its fields)", the
default: its pages show breadcrumb, title, picture, description, a facts list of the short
fields and the formatted texts, inside the site's page layout (header, footer), with room
after them for components of the item's own.

### User Story 2 - Every language at once (P1)

Turning the shop's products (English and Portuguese) into a type gives 8 items in each
language, translations of each other: `/en/help/serving-bowl/` "Serving bowl € 48" and
`/pt-br/help/serving-bowl/` "Saladeira R$ 190", the language switcher between them.

### Edge Cases

- A template named like the type exists: the new one is `<type>-page` (`-2`...).
- A site without a page template: the fields alone.
- A language's table with a row more than the main one: an item of its own there.
- Columns matched by header, else by place.
- Field labels come from the main language's headers. Another language's label is its own
  header when that differs, else the CMS's translation of a common field name (price,
  category, featured, date...: `site.field.<name>`); the rest are set in Edit type.
- An item's photo with no description of its own (a file name is none) is described by the
  item's title on its page.

## Requirements *(mandatory)*

- **FR-001**: Saving a new type without a template MUST make its own (model-template.js).
- **FR-002**: The conversion MUST read the collection of the same name in every language
  and make each row's item in each, the main language's rows naming them.
- **FR-003**: Choosing an existing template keeps working as before.

Follow-up (specs/046): in the template editor, a type's template shows each field's name in its
place ([Name] as the heading, a grey box named [Image], [Price] in the facts), as AEM shows
placeholders, instead of empty components; an empty text component renders nothing, never
"undefined".
