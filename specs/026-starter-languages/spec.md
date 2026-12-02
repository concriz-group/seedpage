# Feature Specification: Starters in several languages

**Feature Branch**: `starters-pt` | **Created**: 2026-10-13 | **Status**: Done

**Input** (owner, 2026-10-13): starter sites in Portuguese, after sites in several
languages (feature 025).

## User Stories

1. **A site in my language (P1).** In the wizard a person picks the site's language among
   the starter's (English, Português); the gallery shows each starter in the wizard's
   language. `npm run google -- create --starter blog --language pt-BR` does the same.
2. **In two languages (P1).** "Also in English" publishes the other language under its
   folder, with the language switcher in the header.

## Requirements

- **FR-001**: A starter in several languages is laid out like a site in several languages
  (`pages/`, `pages/pt-br/`, `fragments/pt-br/`, `data/pt-br/`, `languages` in the site
  tab); `starter.json` has `i18n.<tag>` with `title`, `description` and image `labels`.
- **FR-002**: `chooseLanguages` puts the chosen language at the root, the others in
  their folders, drops the rest, and keeps links between pages and fragments right;
  the `messages` tab follows (the main language's text in `text`).
- **FR-003**: Every starter builds with no warnings in each language, alone or with the
  others (a test).
