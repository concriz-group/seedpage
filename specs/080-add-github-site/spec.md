# Feature 080: add a GitHub site by its address

Open work item 3 (`docs/next-session.md`: "adding a GitHub site by its address in the
hub"). The list of sites could add an existing site from its Drive folder's link or a
folder's path, but not from GitHub, where the starters and seedpage.uk live as
repositories people can fork.

## Requirements

- FR-001 "Add existing site" accepts `https://github.com/<owner>/<repo>` (with `.git` or a
  path after it).
- FR-002 The repository is copied into a folder of SeedPage home not taken yet (named as
  the repository), with the GitHub sign-in of this computer when there is one (a private
  repository), and put in the list as a site kept on GitHub, in step with it like a site
  SeedPage made there.
- FR-003 A repository already in the list is not copied again.
- FR-004 A repository GitHub does not show (404, a refused sign-in) says `no_repo`; one
  without `conf/site` and `content/pages` says `not_a_site`; nothing is left behind.
- FR-005 The dialog's label, hint and errors say GitHub, in every locale.
