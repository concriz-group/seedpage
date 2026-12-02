# Research: SEO essentials

## Link relations: per link or by rules

- **Decision**: site-wide rules (`nofollow_links`: `external` or domains; `sponsored_links`:
  domains), applied to the rendered HTML.
- **Rationale**: a Google Docs link holds only its URL, so a per-link choice cannot exist on
  Drive sites; rules work the same on every storage. Adobe Edge Delivery, also authored in
  Docs, decorates links by domain rules for the same reason.
- **Alternatives**: per-link `rel` in folder/Git JSON (storage-dependent, later if asked);
  URL conventions such as a `#nofollow` suffix (leaks into the address, surprising).

## Where to add `rel`

- **Decision**: one pass over the final page HTML, matching `<a` opening tags that carry an
  `href`, adding ` rel="…"`.
- **Rationale**: the HTML is ours (every attribute escaped), so a narrow pattern is safe;
  every component, fragment and navigation is covered at once.
- **Alternatives**: in `doc-content` and each component (repeated rule).

## robots.txt

- **Decision**: written on full live builds when the site has a domain and sits at its root
  (no base path): `User-agent: *`, `Allow: /`, `Sitemap: <address>/sitemap.xml`.
- **Rationale**: crawlers read `robots.txt` only at the host root; under a subfolder the
  file would be ignored (`docs/design/delivery.md`). Previews keep the closed file from
  `preview-stamp`.
- **Alternatives**: always write it (useless under a subfolder, relative sitemap invalid);
  keep none (owner reversed that decision 2026-12-02).

## JSON-LD and the CSP

- **Decision**: one `<script type="application/ld+json">` in the head; JSON from
  `JSON.stringify` with `<`, `>`, `&`, U+2028, U+2029 written as `\uXXXX`.
- **Rationale**: a script element of a non-JavaScript type is a data block: browsers do not
  run it, and CSP `script-src` governs execution, so no violation is raised. Escaping `<`
  makes `</script>` impossible inside it. Search engines recommend JSON-LD.
- **Alternatives**: microdata in the markup (spreads through every component template).

## What each page describes

- Home page of a language (and of a one-language site): `WebSite` (name, url, inLanguage)
  and `Organization` (name, url, logo when the site has one).
- A page with `date`: `Article` (headline, datePublished, inLanguage, image when it has a
  share image, mainEntityOfPage).
- Below a home page: `BreadcrumbList` from the trail the breadcrumb component uses.
- Without a domain: only `Article` (URLs would be relative, which schema.org consumers
  reject).

## Images without description

- **Decision**: from the images the page Doc holds (`parsed.images`): empty alt, or alt that
  is a file name (ends in an image extension), the default a folder site gives an image
  without `alt`.
- **Alternatives**: scanning the HTML for `alt=""` (also flags images left empty on purpose,
  such as the logo beside the site name).

## Broken internal links

- **Decision**: the page's own links (`parsed.links`) whose address starts with `/` (or the
  site's own origin), compared without query and anchor against the built pages' addresses
  and the published file prefixes (`/assets/`, `/data/`, root files). Links to deleted
  Docs keep their `broken_link` warning.
- **Alternatives**: checking the final HTML of every page (fragments repeat the same links
  on every page; their own check belongs to fragments, out of scope).
