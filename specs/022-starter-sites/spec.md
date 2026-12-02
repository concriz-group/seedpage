# Feature Specification: Starter Sites and Gallery

**Feature Branch**: `022-starter-sites` | **Created**: 2026-10-13 | **Status**: Done (step 1)

**Input**: step 1 of `docs/design/basic-edition.md` §6: starter packages and their
gallery, with no Google access needed.

## User Stories

1. **A sample site per kind of business (P1).** A starter is a package of data in
   `starters/<name>/`: the site's pages and fragments as Doc models, its `site.config`
   tabs, its collections and its image list. Two ship: a restaurant (menu from a
   collection, by category) and a blog (articles with tags and authors).
2. **A gallery to choose from (P1).** `npm run starters` builds every starter with the
   normal pipeline, under its own folder, and a home page with a card for each.
3. **Made yours (P2).** `{site.name}` in any text becomes the chosen name. Images are
   placeholders with a color and a label until the owner replaces them.
4. **Always valid (P1).** A test builds every starter and fails on any warning.

## Requirements

- **FR-001**: Package files: `starter.json` (name, title, segment, description, language,
  images with color and label), `site.json` (tabs), `pages/**.json`,
  `fragments/*.json`, `data/*.json`, optional `components/**`.
- **FR-002**: A Doc model has `title`, `content` (component tables and running text:
  `h1`, `h2`, `h3`, `p`, `hr`) and `metadata` rows. Links name a page (`page`), a
  fragment (`fragment`) or an address (`href`).
- **FR-003**: Collections accept `filter | column = value`, so a menu shows one category.
- **FR-004**: The in-memory site has the shape of a real Drive site (`conf/`, `content/`),
  so the wizard can later write the same folders and files.
