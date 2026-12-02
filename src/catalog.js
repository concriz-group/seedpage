'use strict';

/**
 * The components a site accepts, as editors see them: the core ones plus the
 * theme's and the site's derived ones, which take their base's description,
 * and template components, which bring their own.
 */

const { EDITOR_TYPES, editorOf } = require('./components');
const { resolveTheme } = require('./theme-manifest');
const { siteComponents } = require('./component-specs');
const { siteSettings } = require('./site-settings');
const { catalogEntry } = require('./template-components');

function entryOf(name, base, spec = {}) {
  const editor = editorOf(base);
  if (!editor) return null;
  const fixed = spec.variants || [];
  return {
    name,
    base,
    fixed,
    variants: editor.variants.filter((v) => !fixed.includes(v)),
    defaults: spec.defaults || {},
    form: editor.form,
    // a theme's or the site's own component is the site's, even when it extends a core one
    group: spec.extends ? 'site' : editor.group,
    fields: editor.fields,
    example: editor.example,
    // fields left empty take the linked page's values (teaser)
    linked: editor.linked || null,
    // pages chosen by hand, offered in the dialog (list-pages)
    ...(editor.picks ? { picks: true } : {}),
  };
}

/** siteCatalog({ components }) -> entries sorted by name; components resolved (component-specs) */
function siteCatalog({ components = {} } = {}) {
  const derived = components;
  const entries = [
    ...EDITOR_TYPES.map((name) => entryOf(name, name)),
    ...Object.entries(derived).map(([name, spec]) => (spec.fields ? catalogEntry(name, spec) : entryOf(name, spec.extends, spec))),
  ];
  return entries.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
}

/** loadSiteCatalog({ store, siteMap, loadTheme }) -> entries, from the theme the site settings name */
async function loadSiteCatalog({ store, siteMap, loadTheme }) {
  const tabs = siteMap.settings ? await store.tabs(siteMap.settings.fileId) : {};
  const theme = resolveTheme(siteSettings(tabs).settings.theme, loadTheme);
  return siteCatalog({ components: siteComponents(theme.components).components });
}

module.exports = { siteCatalog, loadSiteCatalog };
