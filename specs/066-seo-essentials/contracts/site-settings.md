# Contract: published output and site settings

## Settings (author interface and `conf/site`)

- `nofollow_links`: `external` | `example.com, partner.org`
- `sponsored_links`: `shop.example, pay.example`
- `validSetting` refuses an entry that is neither `external` (nofollow only) nor a domain.

## Published page

- Every `<a href>` to a matching host: ` rel="nofollow"`, ` rel="sponsored"` or
  ` rel="nofollow sponsored"`.
- In `<head>`, at most one `<script type="application/ld+json">` holding a JSON array of
  schema.org objects (`@context: https://schema.org`).

## Published site files

- `/robots.txt`, only on a full live build of a site at its domain's root:

```text
User-agent: *
Allow: /

Sitemap: https://example.com/sitemap.xml
```
