# Tasks: Preview Feedback and Single-Page Rebuilds

- [X] T001 [US4] Panels:
  - Components and History close when pressed again (`aria-expanded`);
  - a × in the panel heading and Escape close them;
  - one panel at a time.
- [X] T002 [US1] Summary-aware dependencies: the build state keeps a hash of each page's
  summary. Dependents of a changed page are rebuilt only when that hash changed.
- [X] T003 [US2] Preview forces the page of its Doc (`path`) to rebuild. The toolbar sends
  the request only after Docs shows it has saved.
- [X] T004 [US3] Watcher defaults: 3 s interval, 2 s settle.
- [X] T005 [US5] Building screen:
  - the service tells the preview routes whether a site's build is queued or running, and
    how the last one ended;
  - HTML requests get the screen, which polls `/.cms/status` and reloads;
  - assets are still served.
- [X] T006 Docs, extension version, quickstart.
