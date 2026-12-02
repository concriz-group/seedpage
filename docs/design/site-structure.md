# Site structure in Drive and the site.config format (implemented in feature 008)

Raised by the product owner; to become its own feature after the base path one.

## 1. Separate what editors use from what is configured once

```text
<site-slug>/
  conf/        site.config, layouts/, templates/, components/   (site admins)
  content/     pages/, fragments/, assets/                       (editors)
```

- **Why**: Drive sharing is inherited by folder.
  - Editors get access to `content/` only.
  - Admins also get `conf/`.
  - Publishing rights (feature 006) already come from Drive sharing, so the split carries
    over to Preview and Publish.
- **Compatibility**: discovery accepts both layouts during a migration period and warns
  about the old one.

## 2. One site, one folder, one repository (decided 2026-10-11)

- **Decision**: each site is its own Drive folder and its own repository. Site folders can
  sit side by side in any parent folder; each entry of the sites file points at its own.
- **Rejected for now**: one shared root holding several `<site-slug>/` folders, with the
  slug as the default base path.
  - Grouping folders already works without it.
  - Sites sharing an address set `base_path` (feature 007); the slug default would save
    one line.
  - Admins of several sites are a Google Group shared on each folder.
  - Automatic discovery of sites under a root is the only real gain and the most complex
    option (targets per slug). Reopen when a client runs many sites.

## 3. A consistent site.config format

Today some tabs are key/value with no header (`site`, `grid`, `theme`), and others are tables
with a header (`breakpoints`, `redirects`, `components`); nothing tells them apart. The
proposal:
- **Every tab starts with a header row.**
- **Two documented shapes**:
  - `key | value` for settings;
  - named columns for lists.
- **Migration**: the old shape is read with a warning that shows the row to add.
- **Template**: a generated template of `site.config` with every tab and an example.

## Settled

- `themes` stay in git only, per the constitution; `components` (site component
  definitions in Drive) move under `conf/`.
- Implemented as feature 008: `specs/008-site-structure/`; the format admins see is in
  `specs/008-site-structure/contracts/site-folder.md`.
