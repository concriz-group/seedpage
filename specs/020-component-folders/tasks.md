# Tasks: Component Folders

- [X] T001 Layered template engine (`component-templates.js`): folder keys, overlay per file, `{{ core }}` renders the overridden file, legacy flat names with `legacy_component_file`
- [X] T002 Core templates adapter (`core-templates.js`) and the markup of `teaser`, `cards`, `hero`, `profile` in `src/components/<name>/*.liquid`, byte for byte the same (checked on Senda)
- [X] T003 Drive `conf/components/` and theme `components/` read as folders; report links to plain Drive files
- [X] T004 `component.json` (fields, variants, defaults, `extends`) in every layer; the `components` tab becomes legacy with a warning
- [X] T005 `<name>.css` and `<name>.js` (decorate) in component folders, loaded on pages using the component
- [X] T006 Component libraries from other repositories ("commons"), pinned by version, as a layer
- [X] T007 Migrate the remaining core components to folders
- [X] T008 Move Senda's flat files into folders
