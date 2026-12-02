# Data model: Publish on Cloudflare Pages too

## Site registry entry (`sites.json`, `site-registry.js`)

New fields `host` and, for Cloudflare, `cloudflare`; `url` stays the site's address.

```json
{ "name": "Bistro", "root": "…", "host": "cloudflare-pages",
  "cloudflare": { "project": "bistro", "account": "a1b2…" },
  "url": "https://bistro.pages.dev/" }
```

- `github-pages`: the repository stays where it is today (`placeOf(entry).pages`, or `github`).
- `cloudflare-pages`: `cloudflare.project` (the name SeedPage made) and `cloudflare.account`.
- A site switched from GitHub keeps `pages`/`github` (the old repository, to tell the person where
  the old copy is and to reuse it if they switch back).

**Reading old entries**: `hostOf(entry)` (pure, `site-registry.js`) returns `host` when present,
`github-pages` when the entry has a `url`, otherwise `null` (not online yet).

**Rules**

- `host` is one of `HOSTS = ['github-pages', 'cloudflare-pages']`.
- `host`, `url` and `cloudflare` change only after a successful publish on that host.

## Cloudflare connection (`cloudflare.json`, owner-only)

```json
{ "token": "…", "account": { "id": "a1b2…", "name": "Ana's account" } }
```

- Written only after the token was checked and, for several accounts, one chosen.
- Emptied (`{}`) when forgotten or refused by Cloudflare.

## Switching host

```text
online on A ──publish on B ok──> online on B (address B, old copy on A told)
            └─publish on B fails─> online on A, unchanged (domain written back to A)
```
