# Tasks: Where a site is published, chosen in one place

- [X] T001 Test `publishingLine(state)` in `src/author-model.test.js`: never published, published on a host with its address
- [X] T002 Implement `publishingLine` in `author/model.js`
- [X] T003 [US1] Wizard: a `where` step with the hosts and what publishing makes, "Publish now" and "Back"; the ready step without hosts; token Back returns to it (`wizard/index.html`, `wizard/wizard.js`, `wizard/wizard.css`)
- [X] T004 [US2] Settings: the "Publishing" group (`author/settings.js`), the panel's `choose()` (`author/publish.js`), wired in `author/console.js`
- [X] T005 Texts in `locales/en.json`, `pt-BR.json`, `es.json`
- [X] T006 Check in `npm start` (isolated home): wizard steps, settings group; `npm run test:coverage`; PR and merge

## Notes from implementation

- Checked in `npm start` (the website's isolated home): the host step with its note per host, the ready step without hosts, the settings group opening the Publish panel on the choice. The full "Put it online" from a new GitHub or Drive site was not run (it makes a real repository).
