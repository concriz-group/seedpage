'use strict';

/**
 * What the author interface reads of a site: the site (settings, grid,
 * templates, components, pages) and one page (its Doc's components by
 * container, its template, properties and layout). Read through the site's store.
 */

const { loadSiteContext, templateFor } = require('./site-context');
const { pageSettings } = require('./page-settings');
const { summarize } = require('./page-summary');
const { isFragmentAddress, fragmentAt, targetTemplate } = require('./fragment-target');
const { splitContainers } = require('./containers');
const { editableContainers } = require('./template-sheet');
const { siteCatalog } = require('./catalog');
const { keyValues } = require('./sheet-tabs');
const { KEYS: SETTING_KEYS } = require('./site-settings');
const { tableOf } = require('./collections');
const { missingAlt, linkedImages } = require('./seo-checks');

/** loadSite({ store, loadTheme }) -> { store, siteMap, context } */
async function loadSite({ store, loadTheme }) {
  const siteMap = await store.map();
  const context = await loadSiteContext({ store, siteMap, loadTheme });
  return { store, siteMap, context };
}

// the author interface's errors carry a code its catalog explains (author.error.<code>)
const NOT_FOUND = 'not_found';
const notFound = (what) => Object.assign(new Error(`${what} not found`), { code: NOT_FOUND });

/** The page at an address (or the fragment at `fragment:<key>`), with its settings Sheet entry. */
/** A page's blocks as its editor sees them: an item's page without its fields table (item-fields.js). */
function ownBlocks(context, page, blocks) {
  return page.item ? require('./item-fields').pageBlocks(blocks, context.models[page.item.model]) : blocks;
}

function pageAt({ siteMap, context }, address) {
  if (isFragmentAddress(address)) {
    const found = fragmentAt({ siteMap, context }, address);
    if (!found) throw notFound(`fragment ${address}`);
    return found;
  }
  const page = context.languages.pages.find((p) => p.address === address);
  if (!page) throw notFound(`page ${address}`);
  return { page, settingsEntry: siteMap.pageSettings[page.path] || null };
}

/**
 * missingPages(context) -> [{ address, language, like }]: where the page tree has a hole, a
 * language with no home or a page above one left out (unplaced); `like` is the same page in
 * the main language, whose title and template a new one takes.
 */
function missingPages({ languages: l }) {
  const have = new Set(l.pages.map((p) => p.address));
  const holes = new Map();
  const add = (address, language) => {
    if (!have.has(address) && !holes.has(address)) holes.set(address, language);
  };
  if (l.multilingual) l.languages.forEach((language) => add(language.prefix, language));
  for (const page of l.unplaced) {
    const language = l.languages.find((x) => x.tag === page.language);
    const parts = page.address.slice(language.prefix.length).split('/').filter(Boolean);
    parts.forEach((_, i) => add(`${language.prefix}${parts.slice(0, i).map((s) => `${s}/`).join('')}`, language));
  }
  const main = l.languages.find((x) => x.main);
  return [...holes.entries()].map(([address, language]) => {
    const local = `/${address.slice(language.prefix.length)}`;
    const like = l.pages.find((p) => p.language === main.tag && p.local === local);
    return { address, language: language.tag, like: like ? like.address : null };
  });
}

/**
 * untranslated(context) -> [{ address, language, from }]: a page of one language not yet in
 * another whose home is there, at the address it would have; `from` is the page to start
 * from, the main language's when it has one. Holes of the tree (missingPages) are left out.
 */
function untranslated(context) {
  const l = context.languages;
  if (!l.multilingual) return [];
  const have = new Set(l.pages.map((p) => p.address));
  const holes = new Set(missingPages(context).map((m) => m.address));
  const main = l.languages.find((x) => x.main);
  const sources = new Map();
  // an item is translated as an item, not as a page
  for (const page of l.pages.filter((p) => !p.item)) {
    const known = sources.get(page.local);
    if (!known || (page.language === main.tag && known.language !== main.tag)) sources.set(page.local, page);
  }
  const out = [];
  for (const language of l.languages) {
    if (!have.has(language.prefix)) continue;
    for (const [local, from] of sources) {
      const address = `${language.prefix}${local.slice(1)}`;
      if (!have.has(address) && !holes.has(address)) out.push({ address, language: language.tag, from: from.address });
    }
  }
  return out.sort((a, b) => a.address.localeCompare(b.address));
}

/** siteInfo(site) -> what the interface shows of the whole site. */
async function siteInfo({ store, siteMap, context }) {
  const sheetUrl = (id) => store.openUrl('sheet', id);
  // the site settings as written (a key not written keeps its default), for the console to edit
  const settingsTabs = siteMap.settings ? await store.tabs(siteMap.settings.fileId).catch(() => ({})) : {};
  const pages = await Promise.all(
    // a detail page is no page of the tree to edit: its item is, in the Content section
    context.languages.pages.filter((page) => !page.item).map(async (page) => {
      const entry = siteMap.pageSettings[page.path];
      const [parsed, own] = await Promise.all([store.page(page.fileId).catch(() => ({ title: '', images: [] })), entry ? store.tabs(entry.fileId).catch(() => ({})) : {}]);
      const { properties } = pageSettings(own, context.breakpoints);
      // what a teaser linking here shows, as the build reads it
      const { description, image } = summarize({ page, title: parsed.title, images: parsed.images, properties, assets: siteMap.assets, taxonomy: context.tags });
      return { address: page.address, path: page.path, local: page.local, name: page.slug, fileId: page.fileId, language: page.language, modified: page.modifiedTime || null, title: parsed.title || page.slug, template: templateFor(context, page, properties).template.name, hidden: properties.hideInNavigation, tags: properties.tags, description, image: image && image.src ? image.src : null };
    })
  );
  return {
    name: context.settings.name,
    // where the site is kept, for the texts that name it: Google Drive, or files (a folder, Git)
    storage: store.kind === 'drive' ? 'drive' : 'files',
    languages: context.languages.languages.map(({ tag, prefix, name }) => ({ tag, prefix, name })),
    containerMode: context.settings.containerMode,
    breakpoints: context.grid.breakpoints,
    templates: Object.values(context.templates).map((t) => ({ name: t.name, label: t.label, editable: editableContainers(t) })),
    policies: context.policies,
    // in nested mode a page may group its components in containers of its own
    components: [...siteCatalog({ components: context.components }).map((c) => ({ ...c, variants: [...new Set([...c.variants, ...context.variantsOf(c.name)])].filter((v) => !c.fixed.includes(v)) })), ...(context.settings.containerMode === 'nested' ? [{ name: 'container', base: 'container', group: 'layout', fixed: [], variants: context.variantsOf('container'), defaults: {}, fields: [], example: [] }] : [])],
    pages,
    // the holes in the page tree, and the pages under them, which are not published
    missing: missingPages(context),
    // the pages of one language not yet in another, to make there from the one they translate
    untranslated: untranslated(context),
    unplaced: context.languages.unplaced.map((p) => ({ address: p.address, path: p.path, name: p.slug, fileId: p.fileId, language: p.language, missingParent: p.missingParent })),
    // the site's tags (content/tags): a slug, a title, a title per language
    tags: context.tags.tags,
    tagsUrl: siteMap.tags ? sheetUrl(siteMap.tags.fileId) : null,
    fragments: Object.keys(siteMap.fragments),
    // each fragment's Doc, so a component showing one opens its editor
    fragmentFiles: Object.fromEntries(Object.entries(siteMap.fragments).map(([key, entry]) => [key, entry.fileId])),
    assetFolders: (siteMap.assetFolders || []).map(({ path, name }) => ({ path, name })),
    fragmentFolders: (siteMap.fragmentFolders || []).map(({ path, name }) => ({ path, name })),
    // the files of content/assets: images go into components from the side panel
    assets: Object.entries(siteMap.assets).sort(([a], [b]) => a.localeCompare(b)).map(([path, e]) => ({ path, fileId: e.fileId, name: e.name || path.split('/').pop(), image: /^image\//.test(e.mimeType || '') || /\.(png|jpe?g|gif|webp|svg)$/i.test(e.name || '') })),
    // what a template's containers and fragments may take (the template editor)
    structureVariants: { container: context.variantsOf('container'), fragment: context.variantsOf('fragment') },
    settingsUrl: siteMap.settings ? sheetUrl(siteMap.settings.fileId) : null,
    // where a person opens a file of the site itself ({id} its id), when its store has such a place
    openUrls: Object.fromEntries(['page', 'sheet', 'asset'].map((kind) => [kind, store.openUrl(kind, '{id}')])),
    settings: { keys: SETTING_KEYS, values: keyValues(settingsTabs.site) },
    // the site's collections (content/data), edited as tables in the console
    collections: Object.keys(siteMap.data || {}).sort().map((key) => ({ key, kind: siteMap.data[key].kind })),
    // content models and their items (author-items.js), edited in the Content section
    models: require('./author-items').modelsInfo(context),
    items: await require('./author-items').itemsInfo({ store, siteMap, context }),
  };
}

/** The file a collection is kept in, as tableOf/fileOf read it: { kind, tabs } or { kind, text }. */
async function collectionFile({ store, siteMap }, key) {
  const entry = siteMap.data?.[key];
  if (!entry) throw notFound(`collection ${key}`);
  if (entry.kind === 'sheet') return { entry, kind: 'sheet', tabs: await store.tabs(entry.fileId) };
  return { entry, kind: 'json', text: String(await store.bytes(entry.fileId)) };
}

/** collectionInfo(site, key) -> { key, kind, labels, rows } */
async function collectionInfo(site, key) {
  const file = await collectionFile(site, key);
  return { key, kind: file.kind, ...tableOf(file) };
}

/** pageInfo(site, address) -> the page's components by container, template, properties and layout. */
async function pageInfo({ store, siteMap, context }, address) {
  const { page, settingsEntry } = pageAt({ siteMap, context }, address);
  const [parsed, tabs] = await Promise.all([store.page(page.fileId), settingsEntry ? store.tabs(settingsEntry.fileId) : {}]);
  const own = pageSettings(tabs, context.breakpoints);
  const { template } = targetTemplate(context, page, own.properties);
  const blocks = ownBlocks(context, page, parsed.blocks);
  const split = splitContainers(blocks, { editable: editableContainers(template), mode: context.settings.containerMode, componentTypes: context.componentTypes, root: template.root });
  return {
    page: { address: page.address, path: page.path, fileId: page.fileId, language: page.language, fragment: page.fragment || null, docUrl: store.openUrl('page', page.fileId), settingsUrl: settingsEntry ? store.openUrl('sheet', settingsEntry.fileId) : null },
    // a fragment has no Heading 1: its name
    title: parsed.title || (page.fragment || page.item ? page.slug : ''),
    template: { name: template.name, label: template.label, structure: template.structure, layout: template.layout },
    properties: own.properties,
    layout: own.layout,
    containers: split.containers,
    // component and marker tables SeedPage has not named yet, and the text between them: the interface names them before changes: a text block is laid out as any component
    unnamed: blocks.filter((b) => !b.id).length,
    // a fragment is not a page: no title asked of it
    // an item's page has no Heading 1 (its title is a field), and its markers come with its first component
    warnings: [...parsed.warnings.filter((w) => !(page.fragment || page.item) || w.code !== 'missing_title'), ...split.warnings.filter((w) => !page.item || w.code !== 'missing_container_marker'), ...(page.item ? [] : missingAlt([...(parsed.images || []), ...linkedImages(blocks)]))],
  };
}

/** checkPage(site, address) -> the problems of the page Doc's containers, with their fixes (doc-check.js). */
async function checkPage({ store, siteMap, context }, address) {
  const { page, settingsEntry } = pageAt({ siteMap, context }, address);
  // an item's fields table sits before its markers by design; its markers come with its components
  if (page.item) return [];
  const tabs = settingsEntry ? await store.tabs(settingsEntry.fileId) : {};
  const { template } = targetTemplate(context, page, pageSettings(tabs, context.breakpoints).properties);
  return store.check(page.fileId, { editable: editableContainers(template), mode: context.settings.containerMode, componentTypes: context.componentTypes, root: template.root });
}

/** templateInfo(site, name) -> a template's structure and layout. */
function templateInfo({ context }, name) {
  const template = context.templates[name];
  if (!template) throw notFound(`template ${name}`);
  return { name: template.name, label: template.label, structure: template.structure, layout: template.layout, allowedModels: template.allowedModels || [] };
}

module.exports = { ownBlocks, collectionFile, collectionInfo, missingPages, untranslated, loadSite, pageAt, siteInfo, pageInfo, checkPage, templateInfo, notFound };
