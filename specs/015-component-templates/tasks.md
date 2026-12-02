# Tasks: Component Templates

- [X] T001 Add the `liquidjs` dependency (`package.json`, `package-lock.json`)
- [X] T002 [US1][US3] `src/component-templates.js`: file names to keys, the safety check,
  parsing once per build, `partial(names, part, vars, core)` with escaping and limits,
  and warnings; tests first in `src/component-templates.test.js`
- [X] T003 [US1] Teaser parts through `ctx.templates` (teaser, carousel, list-pages), with
  `renderBlock`/`renderPage` passing `templates`; core output unchanged
- [X] T004 [US1] Theme templates: `components/*.liquid` of the theme chain, later themes
  winning
- [X] T005 [US2] Discovery keeps file names in `conf/components/`; the pipeline loads Drive
  templates, stamps them as an external and reports their warnings with the file
- [X] T006 [US3] Warning texts `invalid_component_template` and
  `unsafe_component_template` in every locale
- [X] T007 Docs: `docs/design/components.md` §6.3, `docs/design/themes.md`, `README.md`,
  `CLAUDE.md`
- [X] T008 Senda: a Drive template on a derived teaser, checked in a Preview
