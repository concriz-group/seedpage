# Feature Specification: Content items for AI agents

**Feature Branch**: `038-agent-items`
**Created**: 2026-11-24
**Status**: Draft
**Input**: Follow-up named in specs/037-content-types "Not in scope": MCP tools and AI chat
operations for items, now that the console has them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An agent reads the content types and items of a site (P1)

A person asks an AI agent (an outside MCP client or the console's chat) about the site's
events. The agent learns the site's content types (fields with their types, where their
pages go) and its items (title, type, group folder, language, page address), and reads one
item's values.

**Independent test**: on the events demo, `get_site` lists the `event` type with its
fields and the four items; `get_item` gives an item's values by field name.

**Acceptance Scenarios**:

1. **Given** a site with a content type, **When** the agent reads the site, **Then** it
   sees each type with its fields (name, type, label, required, choices) and each item
   with its id, title, type, group folder, language and page address.
2. **Given** an item, **When** the agent reads it, **Then** it gets its values by field
   name: text as text, rich text as lines with the little Markdown pages use, a link as
   `{ text, href }`, a picture of the site as `{ asset: <path> }`.

### User Story 2 - An agent writes items (P1)

The person asks the agent to add an event, change a date, translate an item, move it to
another group folder, or delete it. The agent does it through the same rules as the
console: values are checked against the type, required fields must be filled, and a
destructive step is marked as such.

**Independent test**: `create_item` makes an event whose page appears in the next build;
a wrong date is refused naming the field; `update_item` changes one field and keeps the
others; `translate_item`, `move_item`, `delete_item` act as the console does.

**Acceptance Scenarios**:

1. **Given** a content type, **When** the agent creates an item with valid values,
   **Then** the item exists with those values and its id and path are returned.
2. **Given** a value that does not fit its field (text in a date) or a required field left
   empty, **When** the agent writes, **Then** nothing is written and the refusal names the
   field and what is wrong.
3. **Given** an item, **When** the agent updates some fields, **Then** the fields not sent
   keep their values.
4. **Given** the console's chat, **When** the AI plans these writes, **Then** they appear
   in its plan like page writes, and `delete_item` is shown as destructive.

### Edge Cases

- A field name the type does not have → refused `unknown_field`.
- A picture path that is not an image asset of the site → refused `unknown_asset`.
- A type or item that is not there → `not_found`.
- An item name already used in that folder → `exists`.
- Translating into the language it is in, or on a site with one language → `not_found`.

## Requirements *(mandatory)*

- **FR-001**: The site outline for agents MUST list the site's own content types (name,
  label, fields with name, type, label, required, translated, choices; the parent page of
  each channel on this site) and every item (id, key, title, type, group folder, language,
  page address).
- **FR-002**: A read tool MUST give one item's values by field name in the agent form of
  FR-003.
- **FR-003**: Values travel as: text, date, datetime, number, yes/no, choice as text
  (numbers and true/false accepted); tags as a list or a comma text; rich text as lines
  (`# ` headings, `- ` bullets, `**bold**`, `[text](url)` per whole line); a link as
  `{ text, href }` or an address; a picture as `{ asset: <path> }` (a site image) or
  `{ text, href }`.
- **FR-004**: Write tools MUST create, update, translate, move (to another group folder)
  and delete items, through the console's own operations, so the same checks apply.
- **FR-005**: A refused value MUST name its field and the reason (required, or the type it
  is not).
- **FR-006**: Delete MUST be marked destructive; the others not.
- **FR-007**: The console's chat MUST get the same tools (one tool table).
- **FR-008**: Every tool text and error text in every locale.

## Success Criteria *(mandatory)*

- **SC-001**: An agent can add an event to the NGO starter and see it listed on the
  volunteer page after a build, without the person opening the console.
- **SC-002**: No item write through an agent can store a value the console would refuse.

## Not in scope

- Creating or changing content types themselves from agents (admin work, stays in the
  console).

## Assumptions

- Agents already follow the plan-then-write rule of the MCP instructions; item tools join
  it unchanged.
