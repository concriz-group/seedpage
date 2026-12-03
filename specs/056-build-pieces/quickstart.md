# Quickstart: validating build pieces

## Measure

```bash
npm run bench:build                 # 3000 pages, folder site and slowed fake Drive
npm run bench:build -- --pages 300  # quicker run
```

Prints, for full build, header change, page change and new page: time, pages rendered, pieces
rendered, Docs read. Record the baseline here before the first change, and the numbers after each
phase.

Baseline, 2026-11-29, 3000 pages (blog starter repeated; header menu at depth 0, see below).
"Google wait" is the read count at 300 reads per minute, the time Google's limit adds on a real
Drive site; the build itself ran against the unthrottled fake Drive.

| Build | Folder site | Fake Drive | Reads | Google wait |
|---|---|---|---|---|
| Full build | 6.7 s | 7.5 s | 6012 | 20 min |
| Header changed | 7.4 s | 8.0 s | 6012 | 20 min |
| Page changed | 1.0 s | 0.9 s | 9 | 2 s |
| Page added | 6.7 s | 7.6 s | 6014 | 20 min |

After indexing `planBuild`'s lookups (`cache.js` walked the whole site for every dependency of
every page): page changed 0.2 s (folder) and 0.1 s (Drive); the rest unchanged.

Findings:

- Rendering 3000 pages takes about 7 s. On a Drive site nearly all the time is reads: two per page
  (its Doc and its settings Sheet).
- With the blog starter's own header (menu depth 1, the default), "Articles" opens a submenu of
  every post: at 3000 posts every page carried 1500 menu links; builds took 50 s and a one-page
  change 30 s. The benchmark uses depth 0.

After kept Docs in builds (Phase 4), 2026-11-29, 3000 pages, Drive site:

| Build | Time | Reads | Google wait |
|---|---|---|---|
| First build (nothing kept yet) | 8.9 s | 6012 | 20 min |
| Header changed | 8.0 s | 2 | 0.4 s |
| Page changed | 0.1 s | 1 | 0.2 s |
| Page added | 7.8 s | 2 | 0.4 s |

SC-001 (header change on Drive under 1 minute) is met by kept Docs alone. The remaining 7 to 8 s
is rendering every page; pieces (Phases 3, 5, 6) would cut that to a second or two and are
postponed (owner's decision, 2026-11-29): rendering is cheap next to reading.

After Phase 5 (pieces within a build), 2026-12-03, 3000 pages. Profiling the header change found
`list-pages` checking each candidate against every page of its language (quadratic: 3.3 of the
6.5 s); a set fixed it. Then the header and footer render once per language (4 pieces).

| Build | Folder site | Fake Drive | Drive, kept |
|---|---|---|---|
| Full build | 2.9 s | 3.4 s | 3.9 s |
| Header changed | 2.9 s | 3.3 s | 3.1 s (2 reads) |
| Page changed | 0.2 s | 0.1 s | 0.1 s |
| Page added | 2.9 s | 3.4 s | 3.1 s |

With the blog's menu at depth 1 (1500 links on every page), the header change on the folder
site went from 35.7 s to 6.6 s. The rest is resolving and rendering each page's own content
(lists of 3000 pages on every post); keeping content pieces between builds would cut it to
about a second and is postponed (tasks.md, Phase 5 status).

After Phase 6 (pages watch the addresses they show), 2026-12-03: a post added rebuilds 1499 of
3001 pages, 1.6 s on the folder site and 1.7 s on the kept Drive (was every page, 2.9 s and
3.1 s). Every post of the bench has a related-posts list over its whole language, so every post
of that language watches it; on the starters a page outside menus and lists rebuilds only itself.

Targets (spec SC-001 to SC-004): header change under 1 minute on Drive and under 10 s in a folder,
page change under 5 s, new page outside a menu writes under 10 pages besides itself.

## Final numbers against the targets (Phase 7, 2026-12-03)

Bench of 3000 pages after Phases 4 to 6 (table above), the starters through
src/build-equivalence.test.js and `npm run lighthouse`.

| Target | Measured | Met |
|---|---|---|
| SC-001 header change on Drive under 1 minute (was 20 min of Google's limit) | 3.4 s building, 2 reads (0.4 s at the limit); publishing itself not timed | yes |
| SC-002 header change in a folder under 10 s | 2.9 s (6.6 s with the blog's 1500-link menu, was 35.7 s) | yes |
| SC-003 one page changed under 5 s | 0.2 s folder, 0.1 s Drive | yes |
| SC-004 news page outside menus writes under 10 pages besides itself | blog starter: a post writes 8 others (posts list, home, the related lists of the 6 posts); a page outside menus and lists writes none. Bench: 1498 others | starters yes, bench no |
| SC-005 nothing changed reads nothing from Google | 0 Docs read (Phase 4, kept Docs) | yes |
| SC-006 every page equals a build from scratch | every starter, through every step of the sequence (fragment, page, page added, translation, moved, added in a folder, removed, settings) | yes |
| SC-007 every starter at 100 | 40 pages at 100 in each category (2026-12-03) | yes |

SC-004's miss on the bench is its content, not the build: every bench post carries a
related-posts list over its whole language, and any of its 1500 posts may list the new one, so
each is rebuilt. Knowing which related lists would really change needs each post's list resolved
again, which is most of what rebuilding it costs (1.6 s for the 1499 pages).

## Guarantee

```bash
npm run test:coverage   # includes the comparison of joined pages with pages rendered from scratch
```

## Browser checks

1. `npm run author:demo -- --starter restaurant`, open a page: the menu marks the current page;
   switch language: the switcher lands on the page's translation; a page without one lands on the
   language's home.
2. Turn scripts off: the menu lists every link without a mark; the switcher goes to the homes.
3. `npm run lighthouse`: every starter keeps 100 in each category.

## Real site

On a Drive site in SeedPage: change the header fragment's text, publish; the console's report
says the header was rendered once per language and how many pages were joined, and no page Doc was
read.
