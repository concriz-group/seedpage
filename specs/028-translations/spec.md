# Feature Specification: Making translations

**Feature Branch**: `translations` | **Created**: 2026-10-14 | **Status**: In progress

**Input** (owner, 2026-10-14): copying and translating content between the main language
and the others was manual. Decisions: the connector makes the copies (write access in
the person's own script, no Google verification needed); machine translation, as a
draft to review, with Apps Script's LanguageApp (Google Translate, no key, a daily quota).

## User Stories

1. **Translate a site (P1).** "Translate into…" in the wizard, or
   `npm run google -- translate --root <id> --to pt-BR`, copies every page, fragment and
   template of the main language that has no version in that language into its folder,
   at the same path, translates the text by machine and marks each page
   `translation | automatic`. A language the site does not list yet is added to
   site.config. Pages already translated are never touched.
2. **Review (P1).** A machine-translated page warns until someone deletes its
   `translation | automatic` row.
3. **Outdated translations (P2).** When the original page is edited after its
   translation, the build warns with the pages to check.

## Requirements

- **FR-001**: Only the text is translated: component names, section-metadata, metadata
  keys and technical values, settings rows (`source`, `filter`...), numbers and addresses
  stay. A paragraph with a link is translated piece by piece, so the link stays.
- **FR-002**: The connector writes only inside the site folder (copies and Doc updates),
  never in a batch; its new scopes are `drive` and `documents`, which the person allows
  once when the connector is updated.
- **FR-003**: The translation service is a connector operation (`translate`), so another
  service (Cloud Translation, DeepL, a language model) can replace it.
