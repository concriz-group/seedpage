# Delivery: hosting targets and HTTP response headers

Status: SeedPage baseline policy is implemented (feature 021, `specs/021-csp/`). Every page
carries the Content Security Policy as a `<meta>` tag, and `_headers` sends it with
`frame-ancestors`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` and the cache
policy. Not yet: host adapters chosen per environment, the `headers` tab, integration
origins.

## 1. Who actually sends the headers

The build only produces files; the **host** answers requests. What can be configured
depends on the host:

| Host | Custom headers | Redirects | How |
|---|---|---|---|
| Cloudflare Pages | yes, by path pattern | yes | `_headers`, `_redirects` files |
| Netlify | yes | yes | `_headers`, `_redirects` (or `netlify.toml`) |
| Vercel | yes | yes | `vercel.json` |
| S3 + CloudFront | yes | yes | response headers policy / functions, set at deploy |
| **GitHub Pages** | **no** | **no** (only `index.html` and `404.html`) | fixed `Cache-Control: max-age=600`; ignores `_headers` and `_redirects` |
| GitHub Pages behind Cloudflare proxy | yes | yes | Cloudflare Transform Rules / Workers, outside the repo |

So on plain GitHub Pages today's `_headers` and `_redirects` are ignored. Only a subset
can be emulated in HTML: `<meta http-equiv="Content-Security-Policy">` works except
`frame-ancestors`, `report-uri`/`report-to` and `sandbox`, and `<meta name="referrer">`.
Cache control, `X-Content-Type-Options`, HSTS and clickjacking protection cannot.

**Decision:** the host is a choice per site and environment, among:

| Host option | For whom | What you get |
|---|---|---|
| `github-pages` (**default**) | simplest setup, personal sites, `dev`/`test` | zero extra accounts; headers and redirects reduced to what HTML can express, with warnings |
| `cloudflare-pages` | sites that want headers, redirects, CSP | everything in this document, from the same repository |
| `github-pages` + Cloudflare proxy | sites already on GitHub Pages with a domain on Cloudflare | headers and redirects applied at the proxy (section 2b) |

Switching host is a configuration change, never a content change: the same build output
and the same `site.config` rules work on every host, each applying what it supports.

The host is operational configuration, not content: it lives in
`environments/<env>.json` (or the site entry of `sites.json`), never in Drive. Editors
choose headers and redirects; operators choose where they are served.

## 2. Headers as data, generated per host

SeedPage keeps one host-independent model of response headers and a **host adapter**
renders it (port and adapter, constitution I):

```
header rules (path pattern → header → value)
   ├─ cloudflare-pages / netlify → _headers
   ├─ vercel                     → vercel.json
   ├─ github-pages               → <meta> tags for what HTML can express + warnings for the rest
   └─ (later) s3-cloudfront      → deploy metadata
```

The host is chosen per environment (`docs/design/environments.md`), so `dev` on GitHub
Pages and `prod` on Cloudflare Pages build from the same content. Each adapter declares
what it supports. The build report lists every rule the chosen host
cannot apply (e.g. `header_unsupported_by_host`), instead of silently dropping it.

## 2b. GitHub Pages behind a Cloudflare proxy

An own domain on GitHub Pages (feature 067): publishing keeps a `domain` setting whose host
is not `github.io`, writes `CNAME` beside the pages, sets the Pages domain through the API,
asks for HTTPS (refused until GitHub's certificate exists, asked again next time) and ends
with the DNS records (`own-domain.js`). An address with a path stops the publish.

GitHub Pages serves the files; Cloudflare, in front of the custom domain, adds headers and
redirects. SeedPage cannot write files that Cloudflare reads in this setup, so the adapter
has two modes:

- **export (first):** the build writes the rules as a reviewable file (Transform Rules and
  Bulk Redirects as JSON) to apply manually or from CI;
- **apply (later):** a deploy step pushes the rules through the Cloudflare API with a
  scoped API token (only that zone, only rules), held as a CI secret and never in Drive
  (`docs/design/security.md`). Each run replaces SeedPage-owned rules, so they cannot drift.

## 2c. Deploy

| Host | Deploy |
|---|---|
| `github-pages` | GitHub Actions publishes the build output (`actions/deploy-pages`), no token beyond the workflow's own |
| `cloudflare-pages` | Cloudflare's Git integration builds from the repository, or CI runs `wrangler pages deploy` with a scoped API token |
| proxy | as `github-pages`, plus the rules step above |

### Publishing from SeedPage (feature 058)

The person's own SeedPage publishes a site on **one** host, GitHub Pages or Cloudflare Pages;
both are always offered (owner's decision, 2026-11-30), never both at once.

- **Cloudflare Pages** is reached with an API token the person makes (Account, Cloudflare
  Pages, Edit) and pastes once; it is checked, kept owner-only beside the GitHub sign-in
  (`cloudflare.json`) and never shown again. Cloudflare offers no device sign-in for other
  apps, so a pasted token is the least-privilege way.
- The site gets a project under a free name (`<name>.pages.dev`); its address becomes the
  site's `domain`, as on GitHub. The build goes up through Direct Upload: files keyed by a
  BLAKE3 hash, only those Cloudflare lacks sent, `_headers` and `_redirects` beside the
  deployment. No repository is needed, so a Drive site publishes without GitHub.
- Free plan limits are checked before anything is sent: 20,000 files, 25 MiB per file
  (stop); 100 header rules, 2,000 characters a line (warning).
- **Switching host** is a publish on the other host. It counts only once that publish
  succeeded; otherwise the old address is written back. The old copy is left online and the
  person is told where. Rejected: publishing to both hosts (two addresses for one site) and
  deleting the old copy (outside SeedPage's own data).
- **Where the host is chosen** (feature 060): only where publishing starts. The wizard's "Put it
  online" opens its own step (both hosts, what publishing makes, "Publish now"), then the token
  if Cloudflare needs one; the site's settings show where it is published and open the Publish
  panel on the host choice. The choice is kept by publishing there.
- Command-line and CI publishing are unchanged.

### Base path and target layout (feature 007)

- **Under a subfolder**: sites served there (GitHub Pages project sites, previews or test
  environments) use the path of `domain` or `base_path`. Sites on their own domain keep no
  prefix.
- **Branch layout**: `docs/` (served, with `.nojekyll`); the build state stays in the
  service's workspace (`state.json`), off the branch.
- **robots.txt**: crawlers only read it at the host root, so under a subfolder the sitemap
  is submitted through Search Console instead. On their own domain, the build writes one
  that allows everything and names the sitemap (feature 066); it is not editable.
- **404.html** (feature 077): both hosts answer a missing address with `/404.html` and
  status 404. A page at `/404/` inside a language is that language's not-found page
  (always `noindex`, hidden from menus, out of the sitemap and the search index); the main
  language's is also written as `/404.html`. A site without one gets a plain page in its
  main language linking each language's home. Every starter has one.

### Incremental builds (feature 056)

A build writes again only what a change touched, and the result always equals a build from
scratch (`src/build-equivalence.test.js` compares them, byte for byte, on every starter through a
sequence of edits).

- **Kept Docs**: on a Drive site the service keeps each Doc and Sheet it read
  (`<workspace>/drive-cache/<site>`, `--cache <dir>` on the command line) and reads again only the
  ones whose `modifiedTime` changed. A header change on 3000 pages reads 2 files, not 6000.
- **What a page depends on**: the files it includes (its settings, fragments, images, data) rebuild
  it when they change; the pages it only shows a summary of (lists, menus, teasers) rebuild it when
  that summary changed; the addresses it watches (`a:`, `p:` a prefix, `f:` a file, `l:` its place
  in every language) rebuild it when a page appears there, moves or goes. Site settings,
  templates, theme and SeedPage's own version rebuild everything.
- **Header and footer once**: a template's fragment is rendered once per language and build and
  placed on every page that shows it the same (kept by its resolved content); its ids are named
  after its place (`header-nav-1`). A component whose markup names the page it is on declares
  `pageBound` (only `share` today) and is rendered with each page.
- **The same header on every page**: the menu's current page (`aria-current`) and the language
  switcher's link to the page's own translation are set in the browser (`nav.client.js`,
  `language-switcher.client.js`, from `<html data-translation-<tag>>`). Without scripts the menu
  marks nothing and the switcher leads to each language's home.
- Kept between builds but not yet: each page's own rendered content (it would save about 2 of
  the 3 seconds a header change takes at 3000 pages; postponed for the risk of stale pages).
  Numbers: `specs/056-build-pieces/quickstart.md`, `npm run bench:build`.

### Preview and live targets

Since feature 010, a site declares only `targets.live`, a branch of the site repository
served by the host:
- **Preview**: built by the service into its workspace and served by it at the site's own
  address (`SEEDPAGE_PREVIEW_URL`, `http://{site}.localhost:8787` locally), with the site at
  the root, behind an unguessable per-site key. It is the release with `noindex` on every
  page, a closed `robots.txt` and no sitemap. It is never written to git.
- **Publish**: pushes that release to the live branch without reading Drive. The release
  keeps site paths, so the live base path (feature 007) is applied at this step (feature
  011).
- **`draft`** is another thing: it builds from `/drafts` (CLI).
- **Failures**: a failed build keeps the previous preview and release; a failed push never
  moves the branch.

## 3. Layers

Most general to most specific, like page metadata (`docs/design/metadata.md`):

```
SeedPage baseline → integrations (computed) → site.config `headers` tab → page metadata (limited)
```

- **SeedPage baseline**, always present:
  - `Content-Security-Policy`: `default-src 'self'`, `script-src 'self'`, `object-src 'none'`,
    `base-uri 'self'`, `frame-ancestors 'self'`, `frame-src` from the embed allowlist;
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
    `Permissions-Policy` with everything off;
  - HSTS on production hosts with HTTPS;
  - cache policy: hash-named assets `immutable` for a year, `styles.css` short, HTML
    `must-revalidate`.
- **Integrations add, never replace.** Each enabled integration contributes the CSP
  origins it declares (analytics `script-src`/`connect-src`, captcha `frame-src`…). No one
  edits the CSP by hand to make an integration work.
- **`site.config` → `headers` tab** for site-wide or per-section rules:

  ```
  path        | header          | value
  /downloads/* | Cache-Control  | public, max-age=86400
  /*           | X-Robots-Tag   | noai
  ```

- **Page metadata**, limited to safe, page-level keys: `cache` (`short`, `default`,
  `long`) and `robots` (already there). Pages do not set arbitrary headers.

## 4. Rules that keep it safe

Header values come from Drive, which is untrusted input (constitution VI):

- Only allowlisted header names. Values are validated per header, so no newline injection
  into `_headers` and no invalid syntax.
- **Security headers can be tightened, never weakened, from Drive.** A rule may add CSP
  origins only through an integration, and may not remove `nosniff`, drop `object-src
  'none'`, allow `unsafe-inline`/`unsafe-eval`, or loosen `frame-ancestors`. Attempts are
  ignored with a warning.
- `Set-Cookie`, `Access-Control-Allow-*` and authentication headers are never accepted
  from Drive.
- Host limits are checked at build time, e.g. Cloudflare Pages accepts a limited number
  of `_headers` rules. Too many rules is a warning that names the host's limit.
- Non-production hosts always add `X-Robots-Tag: noindex` (constitution VII).

## 5. Inline script and CSP

`script-src 'self'` forbids today's inline search script. Before CSP ships, the script
moves to a hash-named file (`/assets/js/search-<hash>.js`), so it is cached as immutable.
The `data-messages` attribute already carries its texts. The same applies to the consent
banner script.

## 6. Modules (when implemented)

| Module | Responsibility |
|---|---|
| `headers` | merges the layers into rules by path, with validation and provenance |
| `csp` | builds the policy from the baseline, the embed allowlist and the integrations |
| `hosts/*` | one adapter per host: renders rules (files or meta tags) and reports what it cannot apply |

`publish.platformFiles` becomes the caller of the chosen host adapter, and `_redirects`
moves behind the same adapters, since GitHub Pages ignores it too.

## 7. Suggested order

1. Host chosen per environment, `github-pages` as the default: meta tags for what HTML can
   express, plus warnings. Move the search script to a file.
2. `csp` + `headers` with the baseline; Cloudflare Pages adapter (today's `_headers`,
   generalized).
3. `headers` tab and page `cache` key.
4. Integration-contributed CSP origins, together with the integrations registry from
   `docs/design/metadata.md`.
5. Cloudflare proxy adapter: export mode, then apply mode.

## 8. Lighthouse 100 (feature 049)

Every page SeedPage publishes scores 100 on Lighthouse (mobile) in performance,
accessibility, best practices and SEO, with nothing to tune. It is a product promise, said
on seedpage.app, so a check keeps it: `npm run lighthouse` (a CI job) builds the
starters, serves them as a static host would (gzip, a 40 ms round trip) and measures each
language's home page and one inner page with a pinned Lighthouse; a page under 100 in any
category fails the job, naming its failing audits. A busy CI machine only makes the
simulated timings slower (the majority of three runs still failed a different page or two in each
run of forty pages), so a page passes once one run scores 100 and fails when three runs in a row
do not; faults in accessibility, best practices or SEO fail every run.

The rules that get there, each in one place:

- the first image of a page's main content loads at once with `fetchpriority="high"`, every
  other image lazily (`first-image.js`);
- the shipped themes preload no font (on a phone a preloaded font takes the main image's
  bandwidth) and use `font-display: optional` (a late font is used from the next page on,
  never swapped in under the reader) (`themes.md` §5);
- the main menu arrives collapsed on narrow screens (`nav--enhanced` in the markup), so its
  script moves nothing; `@media (scripting: none)` shows it to visitors without scripts;
- a site without its own icon names a default one (its initial on its primary color,
  inside the page), so browsers never ask for a missing `/favicon.ico`;
- headings follow the page outline whatever level a component chose (`heading-outline.js`);
- a card's link names its card for screen readers and search ("Learn more: Taxes");
- `--color-accent-text` is the accent made readable on the page background, whatever color
  a theme, palette or site picks; themes use it where the accent is text;
- controls are at least 24 px tap targets (carousel indicators).
- a page's theme stylesheets are joined into one file (`style-bundle.js`, under
  `/assets/theme/pages/`, shared by pages that load the same ones): each stylesheet is a
  request that holds the first paint, and five of them cost the main image about 200 ms.

Not in the check: response headers and cache lifetimes, the host's part (sections 1-2).
The local server answers after a round trip on purpose: Lighthouse simulates a slow phone
network from the order requests finished in, and an instant server puts every request on
the main image's path.
