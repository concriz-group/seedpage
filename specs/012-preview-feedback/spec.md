# Feature Specification: Preview Feedback and Single-Page Rebuilds

**Feature Branch**: `012-preview-feedback` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: User testing of features 010 and 011:
- Preview after an edit showed nothing new, and the edit appeared about 25 s later;
- one edit rebuilt four pages;
- a stale page shown at once feels finished;
- the toolbar panels do not close from their buttons.

## User Stories

1. **One edit rebuilds one page (P1).** A changed Doc rebuilds its own page. The pages
   that show its summary (title, description, image, date, tags, author) are rebuilt only
   when that summary changed.
2. **Preview shows the edit (P1).** Preview waits until Docs has saved, and always
   rebuilds the page of the Doc it was pressed on, even if Drive's modified time still
   lags.
3. **Edits show quickly without pressing anything (P2).** The service checks Drive every
   3 s and groups bursts for 2 s.
4. **Panels behave (P2).**
   - The button that opens a panel closes it.
   - A × sits beside the panel heading, and Escape also closes it.
   - One panel is open at a time, and its button shows it is pressed.
5. **No stale page while building (P1).** While a build of the site is queued or running,
   a preview page answers with a "Building the preview…" screen. The screen reloads the
   page when the build ends, and says why if it failed. The first visit, before any
   preview exists, shows the same screen instead of "not found". Assets are always served.

## Success Criteria

- **SC-001**: Adding a block to an article rebuilds 1 page.
- **SC-002**: Preview after an edit shows it, with no second press.
- **SC-003**: Without pressing anything, an edit shows within 10 s of Docs saving it.
- **SC-004**: No preview page shows content older than a build in progress.
