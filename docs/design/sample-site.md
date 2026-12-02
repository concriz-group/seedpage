# Sample site: "Senda", a design replica of WKND

Status: analysis done, not implemented. Senda is the fictional brand of the **sample
site** only (an adventure and travel magazine). It is not SeedPage brand, which is still
undecided (`docs/design/distribution.md`).

## Why

The sample site exercises SeedPage end to end with a realistic design: themes, new blocks,
header and footer, localized content. It replicates the **design** of Adobe's WKND
reference site (https://wknd.site/us/en.html), not its assets:

- the WKND code is MIT-licensed (`adobe/aem-guides-wknd`), so its styles may be studied
  and adapted, with credit;
- the WKND logo and name are Adobe's; Senda uses its own name and logo;
- WKND photos are Adobe Stock, licensed for viewing the demo only. Senda uses
  freely licensed images (e.g. Unsplash, Pexels) or generated ones;
- WKND texts are not copied; Senda has its own copy.

## Design tokens (measured on wknd.site, 2026-10-10)

| Token | Value |
|---|---|
| Text color | `#202020` on `#ffffff` |
| Accent (buttons, title underline) | `#ffea00` |
| Panels (featured teaser text) | light grey, about `#ebebeb` |
| Footer and utility bar | `#202020` background, light text |
| Body font | Source Sans Pro, 18px, line height 1.5 (paragraphs 1.75) |
| Heading font | Asar (serif), weight 400: h2 36px, h3 24px |
| Small headings, nav, buttons | Source Sans Pro 14–16px, uppercase, weight 600 (nav 400) |
| Content width | about 1136px of text column inside a 1164px container |
| Wide sections | `min(87.5vw, 1680px)`, centered (hero, "next adventure", footer): senda token `wide-max` |

Fonts are on Google Fonts under the Open Font License.

Breakpoints in the WKND CSS: `475`, `767/768`, `1024/1025`, `1165`, `1200/1201` px. As a
Senda grid preset: `xs 0`, `sm 476px`, `md 768px`, `lg 1025px`, `xl 1201px`, with the
container capped at `1164px`.

## Page anatomy (home)

1. **Utility bar** (dark): sign in (out of scope) and language selector.
2. **Header** (white, sticky, shadow on scroll): logo left, uppercase nav (Magazine,
   Adventures, FAQs, About us), search field. Below 1025px the nav collapses into a
   toggle.
3. **Hero carousel**: full-width image slides with a white text panel overlapping the
   bottom-left (title, text, yellow button), dots and previous/next arrows.
4. **Teasers**: image and text, with links.
5. **Featured teaser**: image (about 2/3) beside a grey text panel with a button. It
   stacks below 768px.
6. **Section title**: serif heading with a short yellow underline.
7. **Card list** ("Recent articles", "Where do you want to go?"): 4 cards per row on wide
   screens, 2 from 768px, 1 on phones. Each card has an image (about 4:3), an uppercase
   bold title and an uppercase grey one-line excerpt with ellipsis, plus a yellow button
   after the list.
8. **Wide teaser** ("Next adventure"): bleeding image with an overlapping white panel.
9. **Separator**, then the **footer** (dark, bleeding): logo, nav, "follow us" icon
   buttons, copyright and fine print.

Other pages to replicate: Magazine (article list and article pages), Adventures (trip
list and trip pages with details), FAQs (accordion), About us.

## What SeedPage needs (gap list)

| Need | Today | Feature |
|---|---|---|
| Fonts, CSS beyond tokens, header behavior | theme tokens only | themes (`docs/design/themes.md`) |
| Header with logo, nav, search, mobile toggle | none | header fragment + `nav` block (themes JS for the toggle) |
| Footer with nav and social icons | none | footer fragment + `social` or `links` block |
| Hero carousel | none | `carousel` block (accessible, minimal JS, reduced-motion aware) |
| Teaser variants (overlap, featured, wide) | `hero`, `cta` | `teaser` block with variants |
| Section title with underline | text | `title` variant or theme CSS on headings |
| Card lists of pages with image and excerpt | `cards`, `list-pages` (text only) | `list-pages` with a `cards` variant and page images |
| Language selector | none | localized content (`docs/design/i18n.md` section 2) |
| Grid preset | `default`, `bootstrap-5`, `tailwind-4` | a `senda` preset (or site `breakpoints` tab) |

## Suggested order

1. Themes feature, with a `senda` theme as the first real theme.
2. Blocks: `teaser`, `carousel`, `list-pages` cards, header/nav, footer.
3. Sample content in Drive: home, magazine (4 articles), adventures (4 trips), FAQs,
   about, in `en` first.
4. Localized content (`pt-BR` as the second language), then the language selector.

## First build against the real Drive (2026-10-10)

Content v0 of Senda lives in a Drive folder shared read-only with the dev builder
(`docs/design/distribution.md`). It uses only the blocks that exist today; images, header,
footer and new blocks come with the features above.

Findings:

- **Horizontal rules share a paragraph with the following text** when Docs converts HTML
  (`horizontalRule` followed by text runs in one paragraph). The parser dropped that
  text. Fixed: a rule is now a region boundary inside the paragraph, and the fake Drive
  builder mirrors the quirk.
- **`googleapis` 144 could not authenticate on Node 26** (`node-fetch` 2: "Premature
  close"). Upgraded to 185, which uses native `fetch`.
- Keyless impersonation with ADC works with the existing `GoogleAuth` code, with no key
  file. IAM grants take a few minutes to propagate.
- HTML with tables converts to Docs tables that parse as blocks. An `.xlsx` with several
  sheets converts to a Sheet with the same tab names, which is the way to seed
  `site.config`. A CSV converts to a single-tab Sheet, which is enough for layouts.
- Full build of 9 pages: about 17 s, because Drive and Docs calls are sequential. A
  no-change incremental build takes about 5 s, spent listing folders.
  **Follow-up:** fetch Docs concurrently, with a limit, to stay under API quotas.
- **Follow-up:** a `cta` block inside an `aside` region renders nested `<aside>`
  landmarks. A block should not pick a landmark element when its region already is one.

## With site chrome and the `senda` theme (2026-10-10)

The Senda folder now has `header` and `footer` fragments, and its `site.config` sets
`header`, `footer`, `theme | senda`, `theme-options` `header | sticky`, and
`default_template | standard`. The template was renamed from `page`, and SeedPage no
longer assumes a template name.

Real build: 9 pages, no warnings. Checked at 375, 900 and 1400px:
- **Header:** dark utility bar and wordmark logo. The uppercase menu collapses behind the
  menu button below 1025px.
- **Content:** Source Sans 3 body and Asar headings, self-hosted. Section titles have the
  yellow underline, buttons are yellow, and article pages have the grey CTA in the
  sidebar.
- **Footer:** dark, with menu, social icons and fine print.
- **Layout:** no horizontal scroll at any width.

A theme change made the next incremental build a full one, as designed.

Still missing for parity with the reference: photos (Picsum, with the components feature),
`teaser` and `carousel` (the home hero is a text-only `hero` for now), and list-pages
cards with images.

## Senda v1 with the core components (2026-10-10)

The Senda content was recreated with the components of feature 004, with photos
referenced from Lorem Picsum. Docs import them, and the build converts them to WebP.

**Home**, in the reference order:
1. carousel of 3 slides;
2. `article-teaser` (a theme-derived featured teaser filled from the linked article);
3. "Recent articles" as `list-pages (cards)` sorted by date, limit 4, with an "All
   articles" button;
4. `trip-teaser` (wide), a component derived in the `site.config` `components` tab;
5. "Where do you want to go?" as trip cards.

**Other pages:**
- 4 articles and 4 trips use the `article` template, which brings the breadcrumb and the
  sidebar CTA;
- Magazine and Adventures are card lists;
- FAQs uses `tabs`;
- the `single-column` and `two-column` layouts gained a `breadcrumb` region.

**Real build:** 13 pages, no warnings. Checked in Chrome:
- carousel next/previous with indicators;
- featured, wide and card layouts;
- tabs;
- breadcrumb and sidebar on articles;
- carousel controls aligned with the content column.

**Notes:**
- Picsum seeds pick random photos, so subjects do not always match the text (a
  cathedral for the desert article). Choosing specific photo IDs per topic would fix
  it.
- The site name is long for the breadcrumb's home item. A short `breadcrumb` label for
  the home page could come later.

## Full page mapping of the reference (2026-10-10)

The first analysis covered only the home page. This maps every page type of wknd.site from
its markup, in reading order. **Bold** marks gaps in SeedPage.

### Magazine (`/magazine`)

- title;
- featured teaser;
- title "All Articles";
- image list (article cards);
- "Members only" text (sign-in, out of scope);
- two teasers.

Ours: `title`, `teaser (featured)`, `list-pages (cards)`, `teaser`. No gap.

### Article (`/magazine/western-australia`)

1. Wide hero image, then a breadcrumb (`Magazine › Western Australia`), title and a byline
   ("By Sofia Sjöberg").
2. Text with section titles and images.
3. An **author bio** (reusable per person: round photo, name, roles, a button).
4. A **"Share this story"** link group.
5. A **list of related articles with dates**.

Gaps:
- **author / profile** component (photo, name, roles, social links), one fragment per
  person;
- **share** links (built from the page URL, no third-party scripts);
- **`list-pages` variant with dates**, and a **related-by-tag** setting;
- an article **hero image above the breadcrumb** (template region and layout).

### Adventures (`/adventures`)

- title;
- teaser;
- "Current Adventures": **tabs as a filter** (All, Climbing, Cycling, Skiing, Surfing,
  Travel). Each tab holds an image list of the adventures with that tag, 16 in All;
- separator.

Ours: the list is dynamic in the reference, by tag. Gap: **`list-pages` filtered by
tag**, and a **filter bar** that groups the same cards by tag (all cards in the markup,
filtering by script, everything visible without it).

### Adventure (`/adventures/climbing-new-zealand`)

1. Breadcrumb (`Adventures › Climbing New Zealand`), a **photo carousel** (images only)
   and the title.
2. **Structured facts**: Activity, Adventure Type, Trip Length, Group Size, Difficulty,
   Price.
3. "Share this Adventure".
4. **Tabs**: Overview, Itinerary, What to Bring, with text and images.

Gaps:
- **`carousel (gallery)`**, image-only slides without warnings;
- a **facts** component (a definition list from key/value rows; today a plain `table`);
- share links.

### FAQs (`/faqs`)

- **Two columns**. Main: title, image, intro text, accordion with plus/minus icons.
  Sidebar: "Need more help?" contact text.

Ours: the two-column layout, `accordion`, `text`. Theme gap: **accordion plus/minus
style**.

### About us (`/about-us`)

- "Our Contributors" and "WKND Guides": short intro, then a **grid of profiles**;
- each profile is a reusable fragment per person (round photo, name, roles, social icon
  buttons).

Gap: the same **profile** component as the article bio, with a `grid` arrangement.

### Breadcrumb

The reference breadcrumb **has no home item**: it starts at the section (`Magazine ›
Western Australia`). Decision for ours:
- no home item by default;
- `breadcrumb (home)` adds one, labeled from the locale catalog (`site.breadcrumb.home`:
  "Home", "Início"), overridable in the `messages` tab or by a `home | …` row in the
  block;
- the site name is never used.

### Reference parity (feature 005, 2026-10-10)

The gap list below is closed. Senda was rebuilt in Drive:
- four author fragments, one without a photo to show the initials;
- articles with the metadata image as the page hero, byline, share, author bio and
  related pages;
- adventures with tags, facts, tabs and an image gallery, listed with a tag filter bar;
- an FAQ with a hero image, an accordion and the newsletter sidebar;
- an About page with two profile grids.

Photos are Lorem Picsum IDs chosen by topic from numbered contact sheets (desert 525,
surf 350, alpine 177 and 29, forest 335, climbing 136). The real build has 13 pages and no
warnings.

The browser check found two problems, both fixed:
- image-only gallery slides showed an empty teaser panel; the teaser now omits its body
  when it has no text;
- four facts wrapped as three plus one; they now fit on one row.

`styles.css` keeps a fixed name, so a browser can serve a stale copy after a rebuild;
hashing it like the theme files is a follow-up for the delivery feature.

### Gap list for the next feature

1. Breadcrumb home behavior above.
2. `profile` component (photo, name, roles, social links; `grid` of profiles) for bios
   and team pages.
3. `share` component (share links from the page URL, no tracking scripts).
4. `facts` component (key/value definition list).
5. `list-pages`:
   - `tag` filter;
   - `related` (pages sharing tags);
   - `dates` variant;
   - a `filter` variant with a tag filter bar.
6. `carousel (gallery)` for image-only slides.
7. Article hero image above the breadcrumb (template plus a `hero` region in
   `two-column`).
8. Senda theme: accordion plus/minus, profile cards, share icons, filter bar.
9. Senda content: author fragments, about page, FAQ with image and sidebar, adventures
   with tags and facts, topic-matched photos.

## Publishing toolbar against the real Drive (feature 006, 2026-10-10)

**Setup**:
- the extension loaded unpacked; its ID is pinned by the manifest key;
- OAuth client in testing mode;
- the build service run locally against the real Senda folder;
- targets are branches of `concriz-group/senda-site` (moved from `concriz-sistemas` on
  2026-11-25), a public repository with
  fictional content;
- a local server stands in for a preview host.

**Preview from the surf article's Doc**:
- the toolbar resolved the Doc;
- the owner got Preview and Publish;
- the build produced 13 pages with no warnings in 46 s (the first, full build);
- commit `e0a22f6` was pushed to `preview` with the editor as author;
- every page carries `noindex`;
- the request was recorded in the history.

**Found and fixed during the run**:
- An empty OAuth client ID opened Google's sign-in and failed with `invalid_client`; the
  toolbar now says what is missing.
- Previews used `draft`, which builds from `/drafts`; previews now build the published
  pages with `noindex`.
- "Open page" opened the live address; from a Doc it now opens the preview, as on an
  author instance.
- Local previews need `http://localhost`, which the sites file now accepts on this machine
  only.

**Open**:
- **A real preview host**: the preview branch has no address yet. The recommendation is
  Cloudflare Pages branch previews behind Cloudflare Access.
- **GitHub Pages serves project sites under a subfolder** (`/senda-site/`): SeedPage needs a
  base path (next feature).
- **`build-state.json` is served with the site**: it holds Drive file IDs and should live
  outside the published files.
- **Still to try**: Publish, a read-only second account, and two simultaneous presses.

## conf/ + content/ and site.config headers (feature 008, 2026-10-11)

- **Moved in Drive**, by the Drive connector acting as the owner:
  - `conf/` holds `site.config`, `layouts`, `templates`;
  - `content/` holds `pages`, `fragments`, `assets`.

  File IDs did not change, so Doc links and the toolbar kept working.
- **First build after the move**: 13 pages, no layout warning; three
  `missing_tab_header` warnings (`site`, `theme-options`, `grid`). `breakpoints`,
  `redirects` and `components` already had headers, and `theme` is empty.
- **Headers added**: one `key | value` row on top of those three tabs. The full build then
  gave 13 pages and no warnings.
- **How the headers were added**: no Sheets connector was available, so the owner allowed
  one write with the builder service account, which is still an Editor on the folder.
  That breaks "the builder only reads" (`security.md`), and it is recorded there as a
  review before production.
- **Still to try**:
  - Preview from the toolbar with the new layout;
  - a second account shared on `content/` only (Preview and Publish as Editor, Preview
    only as Viewer).
- **Preview into the git target (2026-10-11)**:
  - the build runner ran without the toolbar sign-in, as a system request;
  - 13 pages, no warnings, commit `5a5d0c3` on `preview`;
  - the branch moved from the old root layout to `docs/` + `.cms/build-state.json`
    (feature 007);
  - served at `http://localhost:8790/senda-site/`: a crawl of 133 references (pages,
    images, CSS, fonts, scripts, search index) found none outside `/senda-site/`;
  - `build-state.json` answers 404, `robots.txt` is `Disallow: /`, pages carry `noindex`,
    and there is no sitemap (previews have none, by design).
- **Found**: the search form's no-JavaScript fallback posts to `/busca/`, a hard-coded
  Portuguese path with no page behind it, so it answers 404. With JavaScript, results
  show in place. This bug predates feature 008.

## Publish to GitHub Pages (features 006 and 007, 2026-10-11)

- **From the toolbar**, on the surf article Doc:
  - Preview answered "no changes" (the preview had just been built);
  - Publish created `main` on `concriz-sistemas/senda-site`: commit `560125b`, authored by
    the editor, 13 pages, no warnings, 47 s, recorded in the history.
- **Pages**: enabled on `main`, folder `/docs`; the first deploy took about 40 s.
- **https://concriz-sistemas.github.io/senda-site/**:
  - a crawl of 133 references found none outside `/senda-site/`, and only the known
    `/busca/` 404;
  - `build-state.json` and `.cms/build-state.json` answer 404;
  - `robots.txt` allows everything and points to the sitemap;
  - `sitemap.xml` lists the 13 pages under the full address;
  - pages carry no `noindex`.
- **Toolbar bugs found and fixed** (PR #11):
  - the sign-in was lost whenever Chrome stopped the idle service worker, so the toolbar
    sometimes did not show;
  - an empty white box stayed when an answer from the worker was lost.
- **Still to try**:
  - search on the live site in a browser;
  - an incremental republish;
  - a second account on `content/` only;
  - two simultaneous Publish presses.

