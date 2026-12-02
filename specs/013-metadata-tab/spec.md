# Feature Specification: Page Metadata in a Docs Tab

**Feature Branch**: `013-metadata-tab` | **Created**: 2026-10-12 | **Status**: Draft

**Input**: User feedback. The `metadata` table has to sit at the end of the page Doc, and
components pasted at the end land after it. The Doc then reads oddly, although the build
does not mind. Google Docs has tabs: keep the page in the first tab and its metadata in a
tab named "metadata".

## User Stories

1. **Metadata in its own tab (P1).** An editor adds a tab named `metadata` to a page Doc
   (or a template or fragment Doc) and puts the `metadata` table there, in the same format
   as today. The build reads it as the page's metadata. The first tab holds the page
   content only, so anything pasted at its end stays content.
2. **Nothing breaks (P1).** Docs with the `metadata` table in the body build exactly as
   before. When both exist, the table in the `metadata` tab wins.

## Requirements

- **FR-001**: The Drive adapter MUST ask the Docs API for every tab
  (`includeTabsContent`).
- **FR-002**: The parser MUST read the page from the first tab. From a tab titled
  `metadata` (any case, also as a child tab), it reads only the tables
  (`metadata`, `template-metadata`, `section-metadata`). Other tabs are ignored.
- **FR-003**: Images in the metadata tab (such as `image`) MUST resolve like images in the
  body.
- **FR-004**: The components panel's tip MUST point editors to the metadata tab.

## Success Criteria

- **SC-001**: A Senda article with its metadata moved to a `metadata` tab builds the same
  page.
- **SC-002**: Every existing test passes unchanged; the old shape still builds.
