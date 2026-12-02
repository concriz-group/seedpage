# Feature Specification: Lists that keep up with the date

**Feature Branch**: `039-dated-lists`
**Created**: 2026-11-24
**Status**: Implemented
**Input**: Follow-up named in specs/037-content-types "Not in scope": scheduled rebuilds so
"from today" lists update by themselves.

## Decision

No scheduler. The local CMS is not always running, and a rebuild from Drive would publish
edits nobody has published yet. Instead the published page carries what a later day needs
and the visitor's browser picks it: the site stays static and the published content stays
the one the person published.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Past events leave the upcoming list by themselves (P1)

An editor publishes an "Upcoming volunteer days" list (`filter | start >= today`). Days
later, with no new publish, a visitor sees only the days still ahead, and the next ones
fill the list's limit.

### User Story 2 - A past list takes an event once it is over (P2)

A "Past events" list (`filter | start < today`) shows an event the day after it happens,
without a new publish.

**Independent test**: build as of one day, open the page on a later day: the lists show
that later day.

### Edge Cases

- Without JavaScript: the list as of the build's day (as before).
- A list left empty on the visitor's day hides.
- A date and time counts from the start of its day, as the build does.
- A filter against a fixed date, or a list chosen by hand: built as before, no script.
- A tag filter (`filter` variant) never brings back an item the date took away.

## Requirements *(mandatory)*

- **FR-001**: A list filtered by a `date` or `datetime` field against `today` MUST carry, in
  its order, the items shown on the build's day and, hidden, the items whose date is after
  the build's day; with a limit, at most 20 more than the shown ones.
- **FR-002**: Each such item MUST carry its date; the list its comparison and limit.
- **FR-003**: A browser script, published only on pages with such a list, MUST show the
  items that pass on the visitor's day, up to the limit, and remove the others.
- **FR-004**: Every other list MUST be built exactly as before.

## Success Criteria *(mandatory)*

- **SC-001**: A page built on 2026-01-01 and opened on 2026-11-24 lists an event of
  2026-02-01 under past events, not upcoming (checked in a browser).
