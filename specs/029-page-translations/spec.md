# Feature Specification: Translating a page from Google Docs

**Feature Branch**: `page-translations` | **Created**: 2026-10-14 | **Status**: In progress

**Input** (owner, 2026-10-14): "how does translating a page work? Is there no rollout
button?" Decisions: the buttons live in the extension's toolbar in Google Docs;
"Update translation" translates only what changed in the original, keeping what a
person corrected (AEM's rollout, with every other part's inheritance kept).

## User Stories

1. **See a page in every language (P1).** A "Translations" button in a page Doc opens a
   panel: each language of the site with the page's state in it (original, translated,
   outdated, not translated) and a link to its Doc.
2. **Create a translation (P1).** For a language without one: "Create translation"
   (this page) or "With the pages under it" (its section), copied and translated by
   machine, marked for review.
3. **Update a translation (P1).** For an outdated one: "Update translation" translates
   again only the texts of the original that changed since the last translation, at the
   same place; texts a person corrected elsewhere stay. When paragraphs or components
   were added or removed, the change is refused with a reason, to be done by hand.

## Requirements

- **FR-001**: Each translation the CMS makes keeps its original's texts in the
  translation memory (`conf/translations/<translation file id>.json`).
- **FR-002**: Seeing the state needs the preview right; creating or updating needs the
  publish right (edit access to `content/`).
- **FR-003**: The service makes translations through the site's connector in its
  `CMS_HOME`; a site without one answers `not_connected`.
- **FR-004**: When a translation job ends, the site is read again and its preview rebuilt.
