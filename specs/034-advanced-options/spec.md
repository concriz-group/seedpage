# Feature Specification: Advanced options hidden by default

**Feature**: 034-advanced-options · **Created**: 2026-11-21 · **Status**: Draft

## Why

The console shows everything the model can do: templates, containers on a grid, the raw
Google Doc and Sheet, the connection for external AI agents. A lay person who only wants
to change the text and photos of their site sees concepts made for whoever builds the
site, and some of them can break its structure. They stay available, behind one switch.

## User Scenarios & Testing

### User Story 1 - A simple console (P1)

A person opens the CMS for the first time. The side menu shows Pages, Fragments, Tags,
Assets, Settings and AI; the page editor offers Edit and Preview; nothing asks them to
understand templates, a 12-column grid or a Doc's tables.

**Acceptance**:
1. Given the option off (the default), then Templates is not in the side menu, the page
   editor has no Layout mode, no "Edit template" and no "Open in Google Docs", the
   settings have no Advanced group nor "Open in Sheets", and the AI page has no
   connection for external agents.
2. Given an address of a hidden view (`#templates`), then the console opens Pages.

### User Story 2 - Turning it on (P1)

Whoever builds or administers the site opens the user menu and ticks **Show advanced
options**. Everything above appears at once, on this computer, in every screen, and
stays on the next time.

**Acceptance**:
1. Given the option ticked, then every hidden entry shows, without reloading.
2. Given the option unticked while the editor is in Layout, then the editor goes back to
   Edit.

## Requirements

- **FR-001** A per-person preference "Show advanced options" in the user menu, kept on
  this computer like the interface's language; off by default.
- **FR-002** Off: hide Templates, the Layout mode, Edit template, Open in Google Docs,
  Open in Sheets, the settings' Advanced group and the external agents connection.
- **FR-003** Nothing is removed: the same features, the same addresses for the template
  editor, the same data.
- **FR-004** Every text in every locale.

## Out of scope

Roles and permissions (who may turn it on), hiding single fields of a dialog.

## Success Criteria

- **SC-001** With the option off, no screen of the console or the page editor mentions
  templates, containers, the grid, Docs or Sheets.
