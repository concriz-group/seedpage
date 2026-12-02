# Feature 076: link and anchor checker

Phase 1 of the documentation plan (`docs/design/documentation.md` §4): no broken link or
anchor across the docs, checked on what the build wrote.

## Requirements

- FR-001 `npm run check-links -- <built folder> [--origin <site address>]` reads every HTML
  file of the output and follows each link to the site: relative, root-relative and absolute
  ones on the site's own address.
- FR-002 A link to a page needs a file (`/a/` is `a/index.html`; `/a` is `a` or
  `a/index.html`); a link with `#part` also needs an element with that id in the target page.
- FR-003 Links to other sites and other schemes are not followed; an address that cannot be
  read counts as broken.
- FR-004 Each broken link is printed with its page, then a total; the command fails when
  anything is broken.
