# Feature Specification: Setup wizard

**Feature Branch**: `wizard` | **Created**: 2026-10-13 | **Status**: In progress

**Input** (owner, 2026-10-13): after the Drive writer, the wizard that chains sign-in,
the starter gallery, customization, creation in the person's Drive, the connector and a
preview (`docs/design/basic-edition.md` §2). The desktop shell (Electron) and "Put it
online" come later and reuse this page.

## User Stories

1. **Start without a terminal (P1).** `npm run wizard` opens the wizard in the browser.
   Later the desktop application opens the same page in its window.
2. **Sign in (P1).** The first step signs the person in with Google (the connector
   sign-in: `drive.file` and the script scopes) and shows the account in use.
3. **Pick and make it yours (P1).** A gallery of the starters (title, segment,
   description). Picking one shows a live preview that follows the site name, a main
   color from a palette and an optional logo from the computer.
4. **Create and connect (P1).** "Create my site" writes the customized starter into the
   person's Drive, installs the connector and waits for Google's authorization, showing
   each step and what to click on Google's screen.
5. **See it (P1).** When connected, the site is built from Drive through the connector and
   shown, with a link to its Drive folder. The site is remembered for the next launch.

## Requirements

- **FR-001**: The customization is one pure step for both the preview and Drive:
  `{site.name}` in every text, the main color in the theme tab (`color-primary`) and the
  logo in the site tab (by asset name).
- **FR-002**: The wizard listens on 127.0.0.1 only and answers only its own host names
  (`127.0.0.1:<port>` for the wizard, `<key>.localhost:<port>` for previews). Every API
  call needs the session key the wizard opened with; previews run on another origin.
- **FR-003**: No inline script or style; the page sets a strict Content Security Policy.
- **FR-004**: Every text comes from the locale catalogs (`wizard.*`), English and
  Portuguese; the page follows `--locale` or the system language.
- **FR-005**: Long steps (create, connect, build) run as a job the page polls; a failure
  shows its message and lets the person try again.
- **FR-006**: The CLI (`npm run google -- create | connect`) and the wizard share the same
  setup code.
- **FR-007**: A logo is a PNG, JPEG or WebP image up to 2 MB.
