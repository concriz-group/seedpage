# Feature 082: llms-full.txt and a setting for both AI files

**Status**: Implemented (2026-12-04)

Follow-up of feature 078 (`specs/078-llms-txt/spec.md`, Later). Asked by the owner on
2026-12-04 ("pode fazer tudo", the open work of `docs/next-session.md`).

## User scenarios

1. An AI answer engine reads `/llms-full.txt` and gets the text of every page of the site
   in one file, so it can answer from the site without crawling each page.
2. A site owner who does not want AI files on the site turns them off in Settings, under
   Search engines; the next build publishes neither `llms.txt` nor `llms-full.txt`.

## Requirements

- FR-001 Beside `/llms.txt`, a published site with an address gets `/llms-full.txt`: the
  same `# <site name>` and `> ` summary, then each listed page as `## <title>`, a
  `Source: <absolute address>` line, its description when it has one, and its text.
- FR-002 The pages and their order are those of `/llms.txt` (FR-002 of 078); on a site
  in several languages each language is a `## <language name>` section, the main one
  first, and its pages are `### <title>`.
- FR-003 A page's text is its main content as a reader sees it: a line per block
  (heading, paragraph, list item, table row), code blocks with their own lines, menus,
  scripts and buttons left out, a line said again right after itself kept once. Pages not rebuilt keep the text
  of their last build (in the build state), so an incremental build writes the same file
  as a full one.
- FR-004 A site setting `llms_txt` (yes or no, default yes) in the site settings (Search
  engines group, "Files for AI answer engines"). With no, neither file is written and a
  published copy goes at the next full build like any file the build no longer writes.
- FR-005 Previews and sites without an address get neither file (as in 078).
- FR-006 The setting's texts exist in en, pt-BR and es; the settings reference page lists it.

## Success criteria

- SC-001 Every starter built with a domain has `/llms-full.txt` holding each page of its
  `/llms.txt`, in the same order.
- SC-002 With `llms_txt` set to no, a build writes neither file.
- SC-003 The build-equivalence test still passes (incremental equals scratch).

## Assumptions

- Plain text, a line per block, is enough for answer engines; headings inside a page are
  plain lines (Later: Markdown with the page's headings and links).
- The search index's text was not used: it holds field names and every repeated label.
- No size limit: the sites SeedPage targets have tens to a few thousand pages.
