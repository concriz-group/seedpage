# Data model: SEO essentials

## Site settings (`conf/site`, `key | value`)

| Key | Value | Default | Parsed as |
|---|---|---|---|
| `nofollow_links` | `external`, or domains separated by commas | empty | `{ external: boolean, domains: string[] }` |
| `sponsored_links` | domains separated by commas | empty | `string[]` |

Domain entries are lower-cased; a leading `www.`, a scheme, a path and a trailing dot are
dropped. An entry that is still not a domain is left out with `invalid_link_rule`.

## Link rule result

`relFor(href)` → `''`, `'nofollow'`, `'sponsored'` or `'nofollow sponsored'`.
Internal (relative, or the site's own host), `mailto:`, `tel:` and `#anchors` → `''`.
A sponsored domain equal to the site's own host is reported once as
`sponsored_internal_domain` and has no effect.

## Structured data facts

| Fact | Source |
|---|---|
| site name | `settings.name` |
| address | `basePathOf(domain).address` + page address |
| language | page language tag |
| title | page title |
| date | page property `date` |
| image | the page's share image address |
| logo | site logo, published, absolute |
| trail | `breadcrumbTrail()` items with titles and addresses |

## Warnings (new codes)

| Code | Fields | Scope |
|---|---|---|
| `missing_alt` | `image` (alt or address) | page |
| `broken_internal_link` | `href` | page |
| `invalid_link_rule` | `key`, `value` | site |
| `sponsored_internal_domain` | `value` | site |
