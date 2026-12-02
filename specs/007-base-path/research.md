# Research: Sites Served Under a Base Path

## R1. Where the prefix is applied

**Decision**: the core keeps working in site paths (`/magazine/ski/`, `/assets/img/…`). One
last build step, `src/base-path.js`, adds the base path to the emitted files:
- **HTML**: the attributes `href`, `src`, `srcset` (each candidate), `action`, `poster` and
  `data-index`, when their value starts with a single `/`.
- **`search-index.json`**: each entry's `path`.
- **`_redirects`**: both sides of each redirect.

The step is pure and runs only when there is a base path. Without one, the files are
untouched (SC-002).

**Alternatives**:
- Threading a URL helper through every renderer and resolver. Rejected: it touches about 15
  modules and every future component must remember it. One step at the end keeps the
  knowledge in one place (constitution II).
- A `<base href>` element. Rejected: it changes how `#anchor` links and relative links
  resolve, and it breaks the table of contents.

**Rules**:
- Protocol-relative (`//`), external, anchor, `mailto:` and `tel:` values are never
  touched.
- A value already under the base path is left as is, so the step is idempotent.

## R2. Theme stylesheets and integrity

Theme CSS is published with Subresource Integrity, so its bytes cannot change after
hashing. `theme-output` writes `url()` references relative to the stylesheet's own
published place (`url("../images/x-<hash>.svg")`). The CSS is then the same under any base
path, and the integrity stays valid; the stylesheet's own `<link href>` gets the prefix
like any other attribute. `styles.css` has no `url()` today, and a test keeps it that way.

## R3. The search script

The inline search script fetches `/search-index.json`. The search block now carries
`data-index="/search-index.json"`, which the base path step prefixes, and the script reads
it. The result links come from the index, which the step also prefixes.

## R4. Base path setting

- **Where it comes from**: the path of `site.config` `domain`
  (`https://concriz-sistemas.github.io/senda-site` gives `/senda-site`). An explicit
  `base_path` in the `site` tab wins; if it disagrees with the domain's path, the build
  warns `base_path_mismatch`.
- **Form**: normalized to one leading slash and no trailing slash, or empty.
- **Full addresses** (canonical, share, sitemap, `robots.txt`) are built from the domain,
  which already holds the path, so they need no change. A test checks them.

## R5. Incremental builds when the base path changes

The base path joins the external stamps that force a full build, as the theme fingerprint
does today, so no page keeps an old prefix.

## R6. Build state outside the served files

**Decision**:
- The pipeline stops emitting `build-state.json` as a site file; it already returns
  `state`.
- Writers store it:
  - the CLI still writes `<out>/build-state.json` (local use, unchanged; `--state <file>`
    can move it);
  - the git target runner uses this branch layout:

    ```text
    docs/                 # the served site (GitHub Pages "branch, /docs folder")
    docs/.nojekyll        # serve files as they are
    .cms/build-state.json # incremental state, never served
    ```
- **Migration**: a branch in the old layout (site at the root, no `.cms/`) is cleared,
  except `.git`, and rebuilt fully once.

**Alternative**: keep the root layout and rely on host rules to hide the state. Rejected:
GitHub Pages has no rule to hide a file.

## R7. GitHub Pages setup for the sample

Pages is enabled on `main`, folder `/docs`, through the GitHub API, after the first Publish
creates `main`. The preview branch keeps the same layout, and a preview host can serve its
`docs/`.

## R9. robots.txt from Drive

- **Source**: `site.config` may have a `robots` tab. Each non-empty first cell is one line,
  kept as written (the directive grammar is the crawler's, not ours).
- **What the CMS adds**: the final `Sitemap:` line, built from the domain.
- **Lines dropped with a warning `robots_sitemap_ignored`**: `Sitemap:` lines in the tab,
  so the address stays the one the CMS knows.
- **Previews** ignore the tab and stay `Disallow: /`.
- **Fallback**: without the tab, today's file.

## R8. Known limitation

A `robots.txt` under a subfolder is not read by crawlers: they only read the host's root.
For project sites, the sitemap is discovered through Search Console or links instead.
Recorded in the delivery design.
