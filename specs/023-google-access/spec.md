# Feature Specification: Google access for the basic edition

**Feature Branch**: `023-google-access` | **Created**: 2026-10-13 | **Status**: In progress

**Input** (owner, 2026-10-13): use the connector script in the person's account now, even
with Google's "unverified" screen, and also have the "correct" path coded: the person's own
sign-in with read scopes, for when Google verifies the app. Spikes:
`docs/design/basic-edition.md` §3b, §3c.

## User Stories

1. **Connect a site without Google Cloud (P1).** `npm run google -- connect --root <folder>`
   signs the person in through the browser, creates and deploys the connector script in
   their account, asks them to authorize it once, and saves where it is. Builds, previews
   and the watcher then read the site through it, including Docs made by hand in Drive.
2. **The verified path (P1).** `npm run google -- login` signs the person in with the read
   scopes (`drive.readonly`, `documents.readonly`, `spreadsheets.readonly`); builds read
   Drive with that sign-in. It works for test users today and for everyone once Google
   verifies the app.
3. **One switch (P1).** `CMS_GOOGLE_ACCESS` = `service-account` (default, today's builder),
   `user` or `connector`. The rest of the CMS does not change: all three implement the Drive
   contract of `drive-client.js`.

## Requirements

- **FR-001**: The connector script (`connector/`) answers `list`, `doc`, `sheet`, `bytes`,
  `meta`, `changesStart` and `changes`, with the same results as the Drive, Docs and Sheets
  APIs, through POST requests carrying a key. It refuses any file outside the site folder.
- **FR-002**: The script ships with every scope it needs, so updating it never asks for a
  new authorization: `drive.readonly`, `documents.readonly`, `spreadsheets.readonly`.
- **FR-003**: Sign-in uses the "Desktop app" OAuth client, the loopback redirect and PKCE.
  Tokens and connector keys are stored outside the repository with owner-only permissions.
- **FR-004**: `connect` waits until the person authorized the script, and says so.
