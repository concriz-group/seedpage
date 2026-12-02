# Contract: Service Changes

> Superseded in part by feature 011: previews moved to their own address
> (`CMS_PREVIEW_URL`, `/.cms/enter`), and `CMS_PUBLIC_URL` and `/preview/<key>/` were
> removed.

## Settings (environment, read by `config.js`)

| Variable | Default | Meaning |
|---|---|---|
| `CMS_WORKSPACE` | `~/.cms-workspace` | per-site previews, releases and build state |
| `CMS_PUBLIC_URL` | `http://localhost:<PORT>` | how browsers reach the service (preview links) |
| `CMS_WATCH_SECONDS` | `10` | Drive change polling interval; `0` disables the watcher |

## Sites file

- `targets.preview` is optional and ignored by the service: previews are served by the
  service.
- `targets.live` is unchanged.

## Routes

- `POST /v1/builds` `{ site, target: "preview" }`: builds the preview (and its release)
  into the workspace. It answers like today; the result has `release: { id, builtAt }`.
- `POST /v1/builds` `{ site, target: "live" }`: publishes the current release, building a
  preview first when there is none. The result has the `release` published.
- `GET /v1/resolve`: `pageUrls.preview` is `<CMS_PUBLIC_URL>/preview/<key><page path>`.
- `GET /preview/<key>/<path>`: sets the cookie `seedpage_preview=<key>` (`HttpOnly;
  SameSite=Lax; Path=/`) and answers `302` to `<basePath><path>`. An unknown key gives
  `404`.
- `GET <any other path>` with the cookie: the file from that site's preview, or `404`. A
  path with `..` gives `400`. Without the cookie: `404`.

## History entry (additions)

`release: { id, builtAt, requester }` on preview and publish entries.
