# Feature Specification: Component Folders (extending like AEM and EDS)

**Feature Branch**: `020-component-folders` | **Created**: 2026-10-13 | **Status**: Done (PRs #46–#53)

**Input** (owner, 2026-10-13): components must extend like Adobe AEM or EDS, not through
mechanisms of our own. An official core, a custom "commons" built on it, and many sites
using that commons.

## The model

Every component is a folder, with the same layout in the core, in a library or theme, and
in a site:

```
components/teaser/
  component.json   fields (dialog), variants, "extends" (like sling:resourceSuperType)
  teaser.liquid    the whole markup (like the component's HTL script)
  title.liquid     one part (like an HTL include)
  teaser.css       styles
  teaser.js        optional decorate(block) in the browser (like an EDS block)
```

| AEM / EDS | Here |
|---|---|
| `/libs` core components | `src/components/<name>/` (core) |
| `/apps` overlay of a file | the same path in a higher layer overrides that file only |
| `sling:resourceSuperType` | `"extends"` in `component.json`: inherit every file, override some |
| HTL script and includes | `<name>.liquid` and part files |
| dialog | `component.json` fields |
| EDS block `decorate()` | `<name>.js` |
| clientlib / block CSS | `<name>.css` |

Layers, lowest first:
1. the CMS core;
2. component libraries and the theme chain, for example a company's "commons" that
   extends the core and is shared by several sites;
3. the site's `conf/components/` in Drive.

A higher layer overrides a file of a lower one. `{{ core }}` renders the file being
overridden, like calling the parent.

## User Stories

1. **Override one file (P1).** `conf/components/teaser/title.liquid` changes the title of
   every teaser; everything else comes from below.
2. **Replace the whole markup (P1).** `conf/components/teaser/teaser.liquid` replaces the
   teaser's markup. It receives every field and the rendered parts (`parts.title`).
3. **Inherit and change (P1).** `conf/components/trip-teaser/component.json` with
   `"extends": "teaser"` inherits markup, fields, styles and scripts, and overrides only
   the files in its folder.
4. **A shared commons (P2).** A component library in its own repository, pinned by
   version, extends the core; several sites use it.
5. **Behavior (P2).** `<name>.js` in a component folder runs `decorate(block)` in the
   browser on pages using the component, as an EDS block does.
6. **Old formats keep working (P1).** The `components` tab (derived and template
   components) and the flat file names of 015–017 still work, with a warning showing the
   folder file to create.

## Requirements

- **FR-001**: The core components' markup lives in `src/components/<name>/*.liquid`.
  With no override, the output is byte for byte what it was.
- **FR-002**: Lookup per file: for the component and then each component it extends, the
  highest layer that has the file wins.
- **FR-003**: Templates outside the core keep the rules of feature 015: escaped values,
  refused scripts and handlers, and a fallback to the layer below with a warning.
- **FR-004**: Every component is migrated to folders, starting with `teaser`, `cards`,
  `hero` and `profile`.
