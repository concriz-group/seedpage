# Implementation Plan: A GitHub site in an organization

- `github.js`: `createRepo(name, description, org)` posts to `/orgs/<org>/repos` when `org` is given.
- `git-site.js`: `createGitSite({ owner })`; the owner is the organization unless it is the
  account itself; a 403/404 from GitHub becomes the `github_owner` error.
- `wizard-actions.js`: `ownerOf(request.owner)` trims and validates (GitHub's name rule),
  `invalid_owner` otherwise; `wizard-routes.js` lets both codes through.
- `wizard/`: the field under the GitHub choice, sent with the request.
- Fake GitHub (`fixtures/github-fake.js`): organizations the account belongs to.
