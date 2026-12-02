# Quickstart: checking SEO essentials

1. `npm run test:coverage`: the module and pipeline tests of this feature pass.
2. Build the demo (`npm run build:demo`) and read `dist/`:
   - `dist/robots.txt` names `https://www.agrocatanho.com.br/sitemap.xml`;
   - the home page head has one `application/ld+json` block with `WebSite` and
     `Organization`; a nested page has `BreadcrumbList`.
3. Add `nofollow_links | external` and `sponsored_links | <a linked domain>` to a copy of a
   starter's `conf/site.json`, build it, and grep the links: outgoing ones carry the
   relation, internal ones none.
4. Open a page in the author interface with an image without description and a link to
   `/en/nowhere/`: the warnings panel lists `missing_alt` and `broken_internal_link`.
5. `npm run lighthouse`: every starter page at 100; the seedpage.uk site at 100 locally.
