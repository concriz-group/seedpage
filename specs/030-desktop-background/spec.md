# Feature Specification: The desktop application in the background

**Feature Branch**: `desktop-background` | **Created**: 2026-10-14 | **Status**: In progress

**Input** (owner, 2026-10-14): next step of the basic edition, "the desktop application
without a terminal": a tray icon and the service in the background
(`docs/design/basic-edition.md` §2, "Afterwards").

## User Stories

1. **The CMS keeps running (P1).** Closing the window leaves the application running with
   an icon in the menu bar (macOS) or the system tray (Windows, Linux). Its menu opens the
   CMS window again and quits the application.
2. **Preview without a terminal (P1).** The application runs the local service itself: each
   site set up on this computer has its preview at `http://<site>.localhost:<port>/`, kept
   up to date when its Docs and Sheets change. The menu lists the sites; "Preview" opens
   that address in the browser.
3. **Publish from the menu (P2).** "Publish" puts the site online again on GitHub Pages (or
   for the first time), as the wizard does, and a system notification says when it is
   live or why it failed.
4. **Start with the computer (P2).** A menu option starts the application at login, in the
   background (icon only, no window).

## Requirements

- **FR-001**: The service inside the application reads the sites of the site registry
  (`<SeedPage home>/sites.json`, written by the wizard and the CLI) through each site's
  connector; it is started again when the registry changes.
- **FR-002**: Its port is 8787, or a free one when that is taken.
- **FR-003**: A site of the registry has its preview without any publishing target.
- **FR-004**: The Docs toolbar can use the service when the application ships the
  extension's OAuth client (`extension-client.json`); without it, the toolbar is refused,
  previews still work.
- **FR-005**: The menu, per site: Preview, Publish, Drive folder, Live site (when online).
- **FR-006**: Every menu text is in the locale catalogs.

## Out of scope

Publishing from the Docs toolbar in the application (the service's git targets and "Put it
online" write different layouts), automatic updates, installers for Windows and Linux.

## Success Criteria

- With the window closed, a Doc edit shows in the preview within the watcher's interval.
- A person never opens a terminal from installing to publishing.
