'use strict';

/**
 * Everything a build reads once for the whole site: settings, theme and its
 * grid, components, policies, templates, languages and external resources.
 */

const { tagTaxonomy } = require('./tags');
const { siteSettings } = require('./site-settings');
const { prepareTheme } = require('./site-theme');
const { gridOf } = require('./grid-adapters');
const { policiesOf } = require('./policies');
const { templateSheet } = require('./template-sheet');
const { modelSheet } = require('./model-sheet');
const { itemPages } = require('./item-pages');
const { pageSettings } = require('./page-settings');
const { siteLanguages } = require('./site-languages');
const { resourcesOf } = require('./external-resources');
const { siteComponents } = require('./component-specs');
const { COMPONENTS } = require('./components');

// containers and fragments of every theme: `full` goes from edge to edge (styles.js)
// a container's or fragment's variations come from the theme: its width is its span, never a variation
const STRUCTURE_VARIANTS = { container: [], fragment: [] };

/** The template a page uses when nothing else applies and the site has none: one editable `main`. */
const FALLBACK_TEMPLATE = {
  name: 'page',
  label: 'Page',
  structure: [{ id: 'main', type: 'container', parent: null, editable: true, policy: null, element: 'main', fragment: null, variants: [] }],
  layout: {},
};

const readTabs = (store, entry) => (entry ? store.tabs(entry.fileId) : Promise.resolve({}));

/**
 * loadSiteContext({ store, siteMap, loadTheme, sites }) -> context with `warnings`
 * sites: { self, stores: { name: store } }, the sites built together (build-all.js): this one's
 * name and the stores of the others, for the items they share (item_sources, canonical addresses).
 */
async function loadSiteContext({ store, siteMap, loadTheme, sites = null }) {
  const warnings = [];
  const fileOf = (entry) => (entry ? { fileId: entry.fileId, fileType: 'sheet' } : {});
  const located = (list, entry) => warnings.push(...list.map((w) => ({ ...w, ...fileOf(entry) })));

  const [settingsTabs, policiesTabs, resourcesTabs, tagsTabs, name] = await Promise.all([readTabs(store, siteMap.settings), readTabs(store, siteMap.policies), readTabs(store, siteMap.resources), readTabs(store, siteMap.tags), store.name()]);
  const site = siteSettings(settingsTabs, { folderName: name });
  located(site.warnings, siteMap.settings);
  const { settings } = site;

  const theme = prepareTheme({ name: settings.theme, loadTheme });
  const grid = gridOf(theme.theme.grid);
  located(grid.warnings, null);
  const breakpoints = grid.breakpoints.map((b) => b.name);

  const declared = siteComponents(theme.theme.components);
  warnings.push(...declared.warnings);
  const components = declared.components;
  const componentTypes = [...Object.keys(COMPONENTS), ...Object.keys(components)];
  // a derived component takes its base's variations too
  const variantsOf = (type) => {
    const base = components[type]?.extends;
    const own = (name) => [...(COMPONENTS[name]?.editor?.variants || STRUCTURE_VARIANTS[name] || []), ...(theme.theme.variants[name] || [])];
    return [...own(type), ...(base ? own(base) : []), ...(components[type]?.variants || [])];
  };

  const policies = policiesOf(Object.values(policiesTabs)[0] || [], componentTypes);
  located(policies.warnings, siteMap.policies);

  const templates = {};
  const sheets = await Promise.all(Object.entries(siteMap.templates).map(async ([key, entry]) => [key, entry, await store.tabs(entry.fileId)]));
  for (const [key, entry, tabs] of sheets) {
    const parsed = templateSheet(tabs, { name: key, breakpoints, componentTypes });
    templates[key] = { ...parsed.template, fileId: entry.fileId };
    located(parsed.warnings, entry);
  }

  const models = {};
  const modelSheets = await Promise.all(Object.entries(siteMap.models || {}).map(async ([key, entry]) => [key, entry, await store.tabs(entry.fileId)]));
  for (const [key, entry, tabs] of modelSheets) {
    const parsed = modelSheet(tabs, { name: key, componentTypes });
    models[key] = { ...parsed.model, fileId: entry.fileId };
    located(parsed.warnings, entry);
  }
  // an item field names a model of this site
  for (const [key, entry] of Object.entries(siteMap.models || {})) {
    const wrong = models[key].fields.filter((f) => f.type === 'item' && f.options[0] && !models[f.options[0].toLowerCase()]);
    located(wrong.map((f) => ({ code: 'unknown_referenced_model', model: key, field: f.name, target: f.options[0] })), entry);
  }
  let languages = siteLanguages(settings, siteMap);
  const others = await otherSites({ sites, settings, models, componentTypes, warnings });
  let canonicalOf = () => '';
  if ((siteMap.items || []).length || Object.keys(others).length) {
    const foreign = Object.fromEntries(Object.entries(others).flatMap(([name, o]) => Object.values(o.models).map((m) => [`${name}:${m.name}`, m])));
    const detail = await detailPagesOf({ store, siteMap, models, templates, languages, breakpoints, foreign });
    for (const [source, other] of Object.entries(others)) {
      if (!settings.itemSources.includes(source)) continue;
      const shared = itemPages({ items: other.siteMap.items, models: other.models, templates, pages: languages.pages, languages: languages.languages, multilingual: languages.multilingual, templateOf: detail.templateOf, site: sites.self, source });
      for (const m of Object.values(other.models)) models[`${source}:${m.name}`] = m;
      detail.pages.push(...shared.pages);
      detail.warnings.push(...shared.warnings);
    }
    warnings.push(...detail.warnings);
    languages = siteLanguages(settings, siteMap, { detailPages: detail.pages });
    canonicalOf = canonicalAddresses({ self: sites?.self || null, models, others, warnings });
  }
  warnings.push(...languages.warnings);
  // a model's detail template (this site's models or another's shown here) has no area for pages to write in, and needs none
  const detailTemplates = new Set(Object.values(models).map((m) => m.template));
  for (let i = warnings.length - 1; i >= 0; i -= 1) if (warnings[i].code === 'template_without_editable_container' && detailTemplates.has(warnings[i].template)) warnings.splice(i, 1);
  const resources = resourcesOf(Object.values(resourcesTabs)[0] || []);
  located(resources.warnings, siteMap.resources);
  // the site's tags (content/tags), a title per language
  const tags = tagTaxonomy(tagsTabs, languages.languages.map((l) => l.tag));
  located(tags.warnings, siteMap.tags);

  return {
    settings,
    tokens: site.tokens,
    theme,
    grid,
    breakpoints,
    components,
    componentTypes,
    variantsOf,
    policies: policies.policies,
    templates,
    models,
    // the stores of other sites whose items show here, by name
    sources: Object.fromEntries(Object.entries(others).map(([name, o]) => [name, o.store])),
    canonicalOf,
    languages,
    resources: resources.resources,
    tags: tags.taxonomy,
    warnings,
  };
}

/**
 * The other sites this one names (item_sources) or its models' channels name, read once:
 * { name: { store, siteMap, settings, languages, models } }. A name not among the sites built together warns.
 */
async function otherSites({ sites, settings, models, componentTypes, warnings }) {
  const named = new Set([...settings.itemSources, ...Object.values(models).flatMap((m) => m.channels.map((c) => c.site).filter(Boolean))]);
  const out = {};
  for (const name of named) {
    if (sites && name === sites.self) continue;
    const other = sites?.stores?.[name];
    if (!other) {
      if (settings.itemSources.includes(name)) warnings.push({ code: 'unknown_item_source', site: name });
      continue;
    }
    const otherMap = await other.map();
    const tabs = otherMap.settings ? await other.tabs(otherMap.settings.fileId) : {};
    const otherSettings = siteSettings(tabs).settings;
    const otherModels = {};
    for (const [key, entry] of Object.entries(otherMap.models || {})) otherModels[key] = { ...modelSheet(await other.tabs(entry.fileId), { name: key, componentTypes }).model, fileId: entry.fileId };
    out[name] = { store: other, siteMap: otherMap, settings: otherSettings, languages: siteLanguages(otherSettings, otherMap), models: otherModels };
  }
  return out;
}

/**
 * canonicalAddresses({ self, models, others, warnings }) -> canonicalOf(page, site?): the absolute
 * address of a detail page on the site of its model's canonical channel (or of the channel naming
 * `site`, an item's own choice), or '' when that is this site or cannot be known.
 */
function canonicalAddresses({ self, models, others, warnings }) {
  const said = new Set();
  return (page, wanted = null) => {
    const model = models[page.item.model];
    const owner = page.item.source || self;
    const siteOf = (c) => c.site || owner;
    const channel = (wanted && model.channels.find((c) => siteOf(c) === wanted)) || model.channels.find((c) => c.canonical);
    const site = channel ? siteOf(channel) : self;
    if (!site || site === self) return '';
    const other = others[site];
    if (!other) {
      if (!said.has(site)) warnings.push({ code: 'unknown_item_source', site });
      said.add(site);
      return '';
    }
    const language = other.languages.languages.find((l) => l.tag === page.language) || other.languages.languages[0];
    return `${other.settings.domain}${language.prefix}${channel.parent ? `${channel.parent}/` : ''}${page.slug}/`;
  };
}

/** The pages made from the site's items, with the templates of their channels' parents read to check them. */
async function detailPagesOf({ store, siteMap, models, templates, languages, breakpoints, foreign = {} }) {
  const parents = new Set([...Object.values(models), ...Object.values(foreign)].flatMap((m) => m.channels.map((c) => c.parent)));
  const isParent = (page) => parents.has(page.local.replace(/^\/|\/$/g, ''));
  const parentTemplates = new Map();
  await Promise.all(languages.pages.filter(isParent).map(async (page) => {
    const entry = siteMap.pageSettings[page.path];
    const tabs = entry ? await store.tabs(entry.fileId).catch(() => ({})) : {};
    parentTemplates.set(page.address, templateFor({ templates }, page, pageSettings(tabs, breakpoints).properties).template);
  }));
  // another site's models name their channels' parents here: this site's pages under them are read too
  const templateOf = (page) => parentTemplates.get(page.address) || null;
  const made = itemPages({
    items: siteMap.items || [],
    models,
    templates,
    pages: languages.pages,
    languages: languages.languages,
    multilingual: languages.multilingual,
    templateOf,
  });
  return { ...made, templateOf };
}

/**
 * The template of a page: its `template` property, else `home` for a language's
 * home and `page` for every other page; a template that does not exist warns.
 */
function templateFor(context, page, properties) {
  const home = page.local === '/';
  // an item's page: its model's template
  const wanted = properties.template || (page.item ? context.models?.[page.item.model]?.template : null) || (home ? 'home' : 'page');
  const found = context.templates[wanted] || (!properties.template && home ? context.templates.page : null);
  if (found) return { template: found, warnings: [] };
  const warnings = properties.template ? [{ code: 'missing_template', template: wanted }] : [];
  return { template: context.templates.page || FALLBACK_TEMPLATE, warnings };
}

module.exports = { loadSiteContext, templateFor, FALLBACK_TEMPLATE };
