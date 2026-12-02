# Feature Specification: Clearer site creation

**Feature Branch**: `052-clearer-create`
**Created**: 2026-11-26
**Status**: Implemented

## Problem

Trying to create a site with `npm start`, the owner found the flow unclear:

- The list of sites said "You are not signed in to Google" with no site in Google Drive,
  as if Google were required.
- The wizard opened on "Sign in with Google"; GitHub was a small link below it.
- The gallery cards were headed by each sample's made-up name ("Orbit"), with an English
  code ("SOFTWARE") above it, so the card did not say what kind of site it makes.

## User Scenarios

1. **Choose where the site is kept** (P1): the wizard opens on two equal choices,
   Google Drive (sign in with Google) and GitHub (a code when the site is created).
   Choosing GitHub goes to the gallery with GitHub chosen.
2. **Recognize a starter** (P1): each card is headed by the kind of site in the wizard's
   language ("Produto de software ou app"), then "Example: Orbit", the description and
   the button.
3. **No needless Google warning** (P2): the list of sites asks for the Google sign-in only
   when one of its sites is kept in Google Drive.

## Requirements

- **FR-001**: Every starter declares `kind`, distinct from its title, in its main language
  and in every `i18n` language.
- **FR-002**: The wizard state carries each starter's `kind` in the chosen language.
- **FR-003**: The wizard's first screen offers Google Drive and GitHub side by side when
  GitHub is available; GitHub preselects GitHub storage.
- **FR-004**: The sites list hides the Google sign-in notice when no site is in Google Drive.

## Success Criteria

- A person can tell what each starter is for without opening it.
- Creating a GitHub site never shows a Google sign-in prompt first.
