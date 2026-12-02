# Feature 077: a page-not-found page for every site

Asked by the owner on 2026-12-02 (`docs/next-session.md`, open work). SeedPage wrote no
`404.html`, so a wrong address on a published site showed the host's generic page
("Page not found · GitHub Pages"). GitHub Pages and Cloudflare Pages both answer a missing
address with the site's `/404.html` and status 404.

## User scenarios

1. A visitor follows an old or mistyped link to a SeedPage site and sees a page in the
   site's own look, saying the page does not exist, with a way back to the home page (in
   each of the site's languages).
2. An author writes the site's not-found page like any other page: a page named `404` at
   the root of a language, with the site's template, header and footer.
3. A site without such a page still gets a plain, readable not-found page in its main
   language, with links to each language's home.

## Requirements

- FR-001 A page whose address inside its language is `/404/` is that language's
  not-found page.
- FR-002 The main language's not-found page is also published as `/404.html`. The host
  serves that one file at any missing address.
- FR-003 Every not-found page is closed to search engines (`noindex`), hidden from menus
  and lists, and left out of the sitemap and the search index, whatever its settings say.
- FR-004 A site with no not-found page in its main language gets a default `/404.html`:
  the site's name, its stylesheet and favicon, a short message in the main language and a
  link to each language's home, in the user-facing texts catalog of every locale.
- FR-005 Addresses in `/404.html` are root-relative (served at any depth) and follow the
  site's base path like every other page.
- FR-006 Every starter has a designed not-found page in each of its languages; the
  language switcher of the main-language one leads to the others.
- FR-007 Lighthouse results of the measured pages do not change (not-found pages are not
  in the sitemap, so they are not measured).

## Success criteria

- SC-001 A missing address on any published SeedPage site answers with the site's own
  page, not the host's.
- SC-002 No not-found page appears in any sitemap, search index or menu.

## Assumptions

- Translated not-found pages (`/pt-br/404/`) are ordinary pages reachable by their address
  and by the language switcher; only the main language's is the host's `404.html`.
- The default page is deliberately plain (no template): a site that wants its header and
  footer writes a `404` page.
