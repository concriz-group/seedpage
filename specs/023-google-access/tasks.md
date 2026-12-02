# Tasks: Google access

- [X] T001 Connector script (`connector/`): contract operations, site-folder check, batch with parallel API reads, permission-aware ping; tested in a fake Apps Script environment
- [X] T002 `connector-drive.js` (batched contract), `connector-setup.js` (deploy, versioned wait for permission), `desktop-auth.js`, `local-secrets.js`
- [X] T003 `CMS_GOOGLE_ACCESS` and `createSiteDrive`; builds, `build-all` and the service read per site; one watcher per change feed; reads per call set by the drive
- [X] T004 `npm run google -- login | connect | status`
- [X] T005 Senda read through the connector: identical output, timings recorded
- [X] T006 Speed: `tree` (whole site in one request), parallel image downloads shared across pages, config and component declarations read together, no prefetch when no page is built, page summaries kept in the build state, connector watched every 10 s
