# Feature Specification: Page Head and SEO Basics

**Feature Branch**: `018-page-head` | **Created**: 2026-10-13 | **Status**: Draft

**Input**: step 1 of `docs/design/metadata.md` §6: key registry, layered resolution, the
basic `<head>` tags and SEO checks.

## User Stories

1. **Pages share well (P1).** A page shared on social networks or messaging apps shows
   its title, description and image. Search engines get a canonical address. Nothing to
   do for editors beyond the `metadata` table they already write.
2. **Defaults by section (P1).** An admin sets defaults once for a group of pages in a
   new `metadata` tab of `site.config` (`path | image | type | robots | ...`):
   `* | image | og.jpg` for every page, `/magazine/** | type | article`. The page's own
   table wins.
3. **Site identity (P2).** In the `site` tab: `title_template` (default
   `{title} | {site}`), `favicon` (a PNG or ICO in `content/assets`) and `theme_color`.
4. **Editors see SEO problems (P2).** Warnings for a missing description, a title over
   60 characters, a description over 160, an unknown metadata key (likely a typo), and
   two pages with the same title.

## Requirements

- **FR-001**: One key registry lists the page metadata keys and how each merges. Unknown
  keys warn `unknown_metadata_key`. Site-only keys (`name`, `domain`, `language`,
  `favicon`) written on a page warn `site_only_metadata` and are ignored.
- **FR-002**: Path rules match `*` (every page), `/a/**` (`/a/` and below), `/a/*` (one
  level below `/a/`) and exact paths. Less specific rules apply first; the template's and
  then the page's own values win.
- **FR-003**: `<head>` gets the title from `title_template`, plus:
  - `description`, `robots`, `canonical`;
  - `og:title`, `og:description`, `og:type` (`article` or `website`), `og:url`,
    `og:site_name`, `og:locale` and `og:image`;
  - a Twitter card;
  - the favicon and `theme-color`;
  - `meta-<name>` keys as `<meta name="<name>">` (verification tags).

  Every value is escaped. The title and description were not escaped before; now they
  are.
- **FR-004**: The share image is the page's `image`, else a rule's, else the first image
  of the page. It goes through the image pipeline and is given as an absolute address.
  Without a `domain`, the tags that need an absolute address are left out.
- **FR-005**: SVG favicons are refused (`invalid_favicon`): an SVG served from the site
  could run scripts.

## Success Criteria

- **SC-001**: A Senda article pasted in a chat app shows its title, description and
  image.
- **SC-002**: Pages without new settings keep their title and description, now escaped.
