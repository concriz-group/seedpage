# Feature Specification: Storage layer (Drive or Git behind one interface)

**Feature**: 035-storage-layer · **Created**: 2026-11-23 · **Status**: In progress
**Design**: [docs/design/storage.md](../../docs/design/storage.md) (approved 2026-11-23)

## Why

The CMS speaks Google Drive below the content level, so a site can only live in Google
Docs and Sheets. Before the public launch a site must also be able to live in a Git
repository of readable files, with the same console, editors, AI chat, components,
themes, build and publishing.

## User Scenarios & Testing

### User Story 1 - Nothing changes for a Drive site (P1)

A person who keeps their site in Drive builds, previews, edits and publishes exactly as
before; the code above the storage no longer knows it is Drive.

**Acceptance**: every existing test passes through the Drive adapter; the nine starters
build with no warnings; the console reads and writes the demo site.

### User Story 2 - A site in a folder of readable files (P1)

A person opens a site kept as files in the starter format (one JSON per page, components
in order, settings as tabs, images as files) and edits it in the console; each change is
a readable change of one file.

### User Story 3 - The folder is a Git repository, kept in sync (P1)

Each save is a local commit; changes go to GitHub grouped, through a local queue that
survives closing the CMS and waits and retries when the service limits requests; the
console pulls others' changes, and a conflict on one component shows both versions field
by field to keep one.

### User Story 4 - Choosing where the site lives (P2)

The setup wizard asks "Google Drive or GitHub"; a GitHub site publishes from its own
repository.

## Requirements

- **FR-001** One site store contract (read: map, page, tabs, bytes, name, check,
  openUrl; write: the author operations) used by the build, the author interface, MCP and
  the AI chat.
- **FR-002** Adapters: Drive, files, Git (files + sync).
- **FR-003** Writes to a remote (Git push, and Drive when it limits requests) go through a
  per-site persistent queue on SQLite (embedded, through an existing job-queue library, not one of our own): one at a time, quick edits of one thing merged, retries with
  growing waits, nothing lost if the CMS closes.
- **FR-004** Raw-file buttons (Docs, Sheets, GitHub) come from the store; none when it
  has no such place.
- **FR-005** Every text in every locale.

## Success Criteria

- **SC-001** A starter copied as a folder opens, edits and builds with no conversion.
- **SC-002** A hundred quick edits produce one push, not a hundred.
