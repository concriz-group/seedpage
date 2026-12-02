# Plan: Publish from the console

**Spec**: [spec.md](spec.md)

## Technical context

Node 22, CommonJS, no new dependency. The list of sites already publishes through
`wizard.actions.online(root, say)` (`wizard-actions.js` → `online-setup.js` →
`put-online.js`), which signs in to GitHub with the device flow, builds from Drive,
uploads to `<owner>/<repo>` and remembers `{ github, url }` in the site registry.

## Design

- `src/publish-routes.js`: `/.cms/api/publish` on the author address.
  - `GET` → `{ url }` (null when not published yet).
  - `POST` → NDJSON: `{ type: 'step', code, params }` per step, then `{ type: 'done', url }`,
    or `{ type: 'error', code }` + `{ type: 'done' }`. A second POST for a site under way →
    409 `busy`. Origin must be the page's own host.
- `src/stream-answer.js`: the NDJSON answer shared with `ai-routes.js` (DRY).
- `serve.js`: the routes when the service has the wizard (`npm run cms`), with
  `publish(site, say) = wizard.actions.online(site.root, say)`.
- `author/publish.js`: the button and its panel (confirm the first time, steps, the GitHub
  code, the link or the error), mounted in both top bars; `author/api.js` `publishState`,
  `publish`.
- Texts `author.publish.*` in every locale.

## Constitution check

Pure route module with injected `publish` (testable without network); TDD; i18n in every
locale; no secret leaves the computer (the GitHub token stays in the CMS home).
