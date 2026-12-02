# Feature Specification: Content Security Policy and baseline headers

**Feature Branch**: `021-csp` | **Created**: 2026-10-13 | **Status**: Draft

**Input**: steps 1 and 2 of `docs/design/delivery.md` §7.

## User Stories

1. **Published sites refuse injected code (P1).** Every page carries a Content Security
   Policy that only allows the site's own scripts, styles and fonts, the allowlisted embed
   hosts in frames, images from the site or https, and nothing else. A script that slips
   into a page through content cannot run.
2. **Works on every host (P1).** On GitHub Pages, which ignores header files, the policy
   is a `<meta>` tag in every page. On hosts that read `_headers` (Cloudflare Pages,
   Netlify), the same policy is also sent as a header, with what only headers can do
   (`frame-ancestors`, `Permissions-Policy`).
3. **Nothing breaks (P1).** The CMS's own pages need no inline script. The search script
   moves to a published file, and the editor toolbar of the extension keeps its styles
   inside pages with the policy.

## Requirements

- **FR-001**: The policy has one definition (`src/csp.js`):
  - `default-src 'self'`; `script-src 'self'`; `style-src 'self'`; `font-src 'self'`;
    `connect-src 'self'`;
  - `img-src 'self' https: data:`; `media-src 'self' https:`;
  - `frame-src` = the embed allowlist;
  - `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`.

  Headers add `frame-ancestors 'self'`.
- **FR-002**: The `<meta>` policy comes right after the charset, before any script or
  style.
- **FR-003**: `_headers` sends the policy, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that turns
  off camera, microphone, geolocation, payment and USB.
- **FR-004**: The search script is a CMS client script (`search.client.js`), loaded only
  on pages with a `search` block.
- **FR-005**: The extension toolbar styles its shadow root with a constructed stylesheet.
