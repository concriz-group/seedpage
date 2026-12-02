# The seedpage.uk website

Planned 2026-11-25. The product's own site, made and published with SeedPage, kept in a
public repository as a working example of a SeedPage site.

## Goal

A product site that sells SeedPage and teaches it:

- **Product**: what SeedPage is, why a static site on the edge is the safest website there
  is, no hosting bill, Google Docs or Git as the place where pages live, 100 on Lighthouse.
- **Learn**: short guides with screenshots, one task each (create a site, a page, a
  content type, a translation, publish to GitHub Pages, a custom domain...).
- **Open source**: the repository, Discussions, how to contribute, the site's own repository
  as an example.

English by default (`/`), Portuguese (`/pt/`) and Spanish (`/es/`).

password365.app is the reference for look and structure only: it is an Astro site, not made
with SeedPage. Nothing is copied from it; whatever it does that SeedPage cannot do yet
becomes a product gap (below), solved in the product, never by hand in the output.

## Rules

- **Made with the product.** The site is a Git folder site edited in the author interface and
  published by SeedPage. If a page needs something SeedPage lacks, the fix is a product
  feature (Spec Kit), not a hand edit of the HTML.
- **Every claim is true and checked.** "100 on Lighthouse" is written only once a check in CI
  measures it on every build of the starters and of this site.
- **No long dashes, no decorative numbering** in the texts (as everywhere).

## Lighthouse baseline (2026-11-25)

Lighthouse 12, mobile, English home page. Starters built from `main` (`npm run starters`) and
served by a plain local server (no compression, no cache headers); Senda measured live on
GitHub Pages.

| Site              | Perf | A11y | Best pr. | SEO | LCP   | Failing audits |
|-------------------|------|------|----------|-----|-------|----------------|
| barber            | 97   | 96   | 96       | 100 | 2.4 s | contrast, console |
| blog              | 91   | 98   | 96       | 100 | 3.4 s | heading order, console |
| business          | 96   | 96   | 96       | 92  | 2.8 s | contrast, console, link text |
| menu              | 97   | 100  | 96       | 100 | 2.5 s | console |
| ngo               | 98   | 100  | 96       | 100 | 2.3 s | console |
| portfolio         | 100  | 98   | 96       | 100 | 1.7 s | heading order, console |
| restaurant        | 99   | 96   | 96       | 100 | 1.8 s | contrast, console |
| shop              | 99   | 95   | 96       | 100 | 2.1 s | contrast, console |
| wellness          | 93   | 100  | 96       | 100 | 3.1 s | console |
| Senda en (live)   | 100  | 96   | 96       | 100 | 1.7 s | target size, console |
| Senda pt-br (live)| 82   | 96   | 96       | 100 | 1.5 s | layout shift, target size, console |

Causes, all in the product:

- **LCP image lazy loaded** (every site): the first large image has `loading="lazy"`. The
  first image of a page should be `loading="eager" fetchpriority="high"`. Main cause of the
  performance scores under 100.
- **favicon.ico 404** (every site, the whole "best practices" loss): publish an icon (the
  site's logo or a default) and link it in `<head>`.
- **Layout shift** (Senda pt-br, 82): the enhanced `nav` changes size after its script runs
  (`nav--enhanced`); its final size must be reserved in CSS before the script.
- **Contrast** (ledger, bistro and other themes): color pairs below 4.5:1. A theme lint for
  contrast, beside the existing width lint.
- **Target size** (Senda): carousel indicators smaller than 24 px.
- **Heading order** (blog, portfolio): `list-pages__title` is an `h3` after an `h1`; the
  level must follow the heading above the component.
- **Link text** (business): repeated "Learn more" links to different pages; teaser and card
  links need text or `aria-label` naming the target.
- **Render-blocking CSS** and `sizes="100vw"` on images that are not full width: smaller
  per-page CSS, `sizes` from the layout width (feature 036 knows it).
- Compression and cache lifetimes are the host's job; measured on the real host only.

## Iterations

Small steps, each one merged and visible.

1. **Lighthouse 100 in the product.** Fix the list above, then a CI job that builds the
   starters, runs Lighthouse on each and fails under 100 in any category. This is a product
   promise from then on. Measured on the nine starters and Senda.
2. **Site skeleton.** The public repository `concriz-group/seedpage-site` created by SeedPage
   itself (wizard, GitHub storage); a `seedpage` theme in the brand (green from the logo,
   product look, dark hero; done in feature 059, extending `launch`); header, footer, language switcher; empty pages for every
   section in en, pt-BR and es; published on GitHub Pages at a test address.
3. **Home.** Hero with the slogan, the security argument, how it works (Docs or Git, build,
   edge), Lighthouse 100, no hosting bill, starters, open source, FAQ, closing call.
4. **Screenshots.** A script that opens the author interface, the wizard and the starters
   in a headless browser and saves screenshots per language (as password365 does per
   language), so they are remade when the interface changes.
5. **Learn section.** Guides, one page each: what SeedPage is; install and start; a site on
   Google Drive; a site on GitHub; pages and components; templates and layout; content types
   and items; data collections; themes; languages and translations; publishing on GitHub
   Pages; your own domain; working with an AI agent (MCP); extending with a new component.
6. **Open source page.** Repository, Discussions, CONTRIBUTING, roadmap, "this site's
   source", license.
7. **Launch.** Domain `seedpage.uk` pointed at the host, product repository made public
   (after a secrets and history review), Lighthouse on the live site, `llms.txt`,
   sitemap, social image.

## Product gaps expected

To confirm while building; each becomes a feature when it appears:

- Device frame around a screenshot (browser window, phone) as an image variant.
- Code block component (commands in the guides), with a copy button.
- Steps component (numbered how-to) and a callout/note.
- Comparison table with check marks (SeedPage vs WordPress vs a hosted builder).
- Sidebar navigation for the Learn section (a `nav` over a folder, current page marked).
- Cloudflare Pages as a publish target: built (`cloudflare-online.js`); not used for launch.
- Own domain in "Put it online": done on GitHub Pages (feature 067, 2026-12-02): the
  `domain` setting is kept, `CNAME` published, the Pages domain set, the DNS records said.

## Slogan ideas

Chosen 2026-12-02 for the hero: **Another week, another hacked website. Not yours.** (pt-BR
"Mais uma semana, mais um site invadido. Não o seu.", es "Otra semana, otro sitio hackeado.
No el tuyo."): the provocation of the CVE line in words everyone reads. The security bands
use "Nothing to hack…", "No login page…" and "Another week, another CVE…"; the fourth band,
for companies with a security team, is "Big company or small, less to defend." Dropped:
"Your website shouldn't need a security team" (reads as dismissing the people who decide).
The other ideas:

- The safest server is the one you don't have.
- Not your server. Not your problem.
- Nothing to hack. Nothing to patch. Just pages.
- No login page. No plugins. No database. No breach.
- Another week, another CVE. Your website won't notice.
- Your website shouldn't need a security team.
- Zero servers, zero patches, zero hosting bill.

## Open decisions

- **Host** (decided 2026-12-02): GitHub Pages, DNS on Cloudflare (A records to GitHub, `www`
  CNAME, proxy off until GitHub's certificate). First published 2026-12-02 from
  `concriz-group/seedpage-site` (`docs/` of `main`, Pages domain `seedpage.uk`).
- **Where the site lives**: GitHub repository (public example anyone can fork) or Google
  Drive (shows the Docs side, but is not public).
