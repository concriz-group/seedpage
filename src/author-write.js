'use strict';

/**
 * The author interface's changes to a site, written through a drive that
 * writes (the person's sign-in, the fake): components inserted, rewritten, moved and
 * deleted in a page's Doc; layout and properties in its settings Sheet; new
 * pages; templates. Every change first names the component tables SeedPage has
 * not identified yet, so their layout can be kept (docs/design/core-model.md §4).
 */

const { splitContainers } = require('./containers');
const { editableContainers } = require('./template-sheet');
const { templateFor } = require('./site-context');
const { pageSettings } = require('./page-settings');
const { allows } = require('./policies');
const { editorOf } = require('./components');
const { slugify } = require('./doc-content');
const { SERVICE_PATH } = require('./service-path');
const { fileOf, checkTable } = require('./collections');
// a text that is not paragraphs (author-routes.js answers it as a bad request)
const BAD_TEXT = 'bad_request';
const { createDocPages } = require('./doc-pages');
const { withLayoutRow, withKeys, structureRows } = require('./sheet-edits');
const { collectionFile, collectionInfo, pageAt, notFound, missingPages, ownBlocks } = require('./author-read');
const { modelFromTables } = require('./collection-model');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const { validSetting, siteSettings: readSettings } = require('./site-settings');
const { targetTemplate } = require('./fragment-target');
const { tagKey, tagMatches, tagTaxonomy, taxonomyRows } = require('./tags');

const refused = (code, fields = {}) => Object.assign(new Error(code), { code, ...fields });
// a file sent from the interface: images and documents, not videos
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const nameOf = (type, variants = []) => (variants.length ? `${type} (${variants.join(', ')})` : type);

/** A cell of a component's example (example-doc's shapes) as the value written into a table cell. */
function exampleValue(cell) {
  if (cell && typeof cell === 'object') {
    if ('link' in cell) return { text: cell.link, href: cell.href };
    if ('list' in cell) return cell.list.map((item) => (typeof item === 'object' ? { text: item.link, href: item.href, bullet: true } : { text: String(item), bullet: true }));
    if ('title' in cell) return [{ text: cell.title, ...(cell.level ? { style: `HEADING_${cell.level}` } : { bold: true }) }, ...(cell.text ? [{ text: cell.text }] : [])];
    if ('image' in cell) return '';
  }
  return String(cell ?? '');
}

const authorModel = require('../author/model');

// a paragraph to write: its text, and its parts' texts making it up when it has parts
const wellFormed = (p) => Boolean(p) && typeof p.text === 'string' && (p.runs === undefined || (Array.isArray(p.runs) && p.runs.every((r) => r && typeof r.text === 'string') && p.runs.map((r) => r.text).join('') === p.text));

/** A parsed cell (doc-content) as the value that writes it back: its paragraphs, headings, lists, a link each, its image. */
function cellValue(cell) {
  if (!cell || cell.kind === 'empty') return '';
  if (cell.kind === 'image') return cell.src ? { image: cell.src } : '';
  if (cell.kind === 'link') return { text: cell.text, href: cell.href };
  // the author interface's reading: each paragraph's heading, bullet and styled parts
  return authorModel.cellToValue({ kind: 'richtext', html: cell.html }).paragraphs;
}

// a value that writes nothing: no text, no link, no image
const blank = (v) => v === '' || v === undefined || (Array.isArray(v) ? v.every(blank) : v !== null && typeof v === 'object' && !v.image && !v.href && !String(v.text || '').trim());
/** A row without the empty cells at its end, which a table with fewer columns does not need. */
const withoutEmptyEnd = (row) => {
  let end = row.length;
  while (end > 0 && blank(row[end - 1])) end -= 1;
  return row.slice(0, end);
};

// the fixes the container checker offers (doc-check.js)
const FIXES = ['remove', 'rename', 'insert-marker-before', 'move-marker-before', 'insert-marker', 'close'];
// a fragment is changed by its components and layout; it has no properties and is not a page to move
const notForFragment = (page) => {
  if (page.fragment) throw refused('not_allowed', { fragment: page.fragment });
};

/**
 * createAuthorWrites({ drive, newId, pages }): the author's operations on a site. `pages` changes a
 * page's content (doc-pages.js in a Google Doc, files-pages.js in a page file); `drive` does the rest
 * through the Drive contract (drive-client.js; a folder answers it too, files-drive.js).
 */
// a new collection's file in Drive: a Sheet, its first row the columns
const sheetCollection = (drive) => async ({ folder, path, name, labels }) => {
  const { id } = await drive.createFile({ folder, path, name, kind: 'sheet' });
  await drive.setSheetTabs(id, { items: [labels] }, { replaceFirst: true });
};

function createAuthorWrites({ drive, newId, pages = createDocPages({ drive, newId }), newCollection = sheetCollection(drive) }) {
  // items of content models (author-items.js), written with the same page writer
  const items = require('./author-items').createItemWrites({ drive, pages, newId });
  const models = require('./author-models').createModelWrites({ drive, pages });
  const templates = require('./author-templates').createTemplateWrites({ drive });
  /**
   * modelFromCollection(site, { key, name, label, template, parent }) -> { name, template, items }: a
   * content type made from a collection, a field per column and an item per row; on a site with
   * languages, the same collection of every language at once, each row its item's translation.
   * No template: the type gets its own, showing its fields. The collections stay as they are.
   */
  async function modelFromCollection(site, { key, name, label = '', template = '', parent = '' }) {
    const l = site.context.languages;
    const [first, ...rest] = String(key).split('/');
    const own = l.multilingual ? l.languages.find((x) => x.folder === first) : null;
    // the main language first: its rows are the items, the others' their translations
    const keys = own ? l.languages.map((x) => ({ key: [x.folder, ...rest].join('/'), language: x.tag })).filter((c) => site.siteMap.data?.[c.key]) : [{ key, language: null }];
    if (!keys.some((c) => c.key === key)) keys.unshift({ key, language: null });
    const tables = await Promise.all(keys.map(async (c) => ({ language: c.language, ...(await collectionInfo(site, c.key)) })));
    const assets = Object.entries(site.siteMap.assets || {});
    const assetOf = (v) => {
      const hit = assets.find(([path, e]) => path === v || e.name === v || path.endsWith(`/${v}`));
      return hit ? { ...hit[1], path: hit[0] } : null;
    };
    // a common field name (price, category...) in each language, when its heading is not translated
    const labelFor = (language, field) => {
      const known = `site.field.${field}`;
      const text = createTranslator({ catalogs: CATALOGS, locale: language }).raw(known);
      return typeof text === 'string' && text !== known ? text : null;
    };
    const made = modelFromTables(tables, { label, template, parent, assetOf, labelFor });
    const saved = await models.saveModel(site, { name, created: true, model: made.model, newTemplate: !template });
    const withTemplate = { ...site, context: { ...site.context, templates: { [saved.template]: { name: saved.template, structure: [] }, ...site.context.templates } } };
    const model = require('./author-models').parsedModel(withTemplate, saved.name, { ...made.model, template: saved.template });
    const next = { ...site, context: { ...site.context, models: { ...site.context.models, [model.name]: model } } };
    for (const item of made.items) await items.createItem(next, { model: model.name, name: item.name, language: item.language, values: item.values });
    return { name: model.name, template: saved.template, items: made.items.filter((i) => i.language === made.items[0]?.language).length, languages: keys.length };
  }

  function splitOf(site, page, blocks, properties) {
    const { template } = targetTemplate(site.context, page, properties);
    const split = splitContainers(ownBlocks(site.context, page, blocks), { editable: editableContainers(template), mode: site.context.settings.containerMode, componentTypes: site.context.componentTypes, root: template.root });
    return { template, split };
  }

  /** The container a change goes into: a template container by name, or a page container by id -> { anchor(index), policy } */
  function containerOf({ template, split }, name) {
    // a fragment's one container starts at the Doc's start (anchor null)
    if (name === template.root) {
      const list = split.containers[name];
      return { anchor: (index) => (index <= 0 || !list.length ? null : list[Math.min(index, list.length) - 1]), policy: null };
    }
    if (split.markers[name]) {
      const list = split.containers[name];
      const policy = template.structure.find((n) => n.id === name)?.policy || null;
      return { anchor: (index) => (index <= 0 ? split.markers[name] : list[Math.min(index, list.length) - 1]), policy };
    }
    const find = (nodes) => {
      for (const node of nodes) {
        if (node.type === 'container' && node.id === name) return node;
        const inside = node.children && find(node.children);
        if (inside) return inside;
      }
      return null;
    };
    const node = find(Object.values(split.containers).flat());
    if (!node) throw notFound(`container ${name}`);
    return { anchor: (index) => (index <= 0 ? node.open : node.children[Math.min(index, node.children.length) - 1]), policy: null };
  }

  async function propertiesOf(site, page, settingsEntry) {
    const tabs = settingsEntry ? await drive.getSheet(settingsEntry.fileId) : {};
    return pageSettings(tabs, site.context.breakpoints).properties;
  }

  /** insert(site, address, { container, index, type, variants }) -> { id }: a component with its example, at a position of a container. */
  async function insert(site, address, { container, index = 0, type, variants = [] }) {
    const { page, settingsEntry } = pageAt(site, address);
    if (!site.context.componentTypes.includes(type) && type !== 'container') throw refused('unknown_component', { type });
    let { blocks } = await pages.identified(page.fileId);
    const properties = await propertiesOf(site, page, settingsEntry);
    // an item's file gets a container's marker with its first component, after its fields
    const split = splitOf(site, page, blocks, properties);
    if (page.item && !split.split.markers[container] && editableContainers(split.template).includes(container)) {
      await pages.append(page.fileId, { marker: container });
      if (site.context.settings.containerMode === 'nested') await pages.append(page.fileId, { marker: `/${container}` });
      ({ blocks } = await pages.identified(page.fileId));
    }
    const target = containerOf(splitOf(site, page, blocks, properties), container);
    if (!allows(site.context.policies, target.policy, type)) throw refused('not_allowed', { type, container });
    const example = editorOf(type)?.example || [];
    const rows = [[nameOf(type, variants)], ...example.map((row) => row.map(exampleValue))];
    const id = newId();
    await pages.insertAt(page.fileId, target.anchor(index), id, type === 'container' ? [[nameOf(type, variants)]] : rows);
    if (type === 'container' && site.context.settings.containerMode === 'nested') {
      const opened = (await pages.blocks(page.fileId)).blocks.find((b) => b.id === id);
      await pages.insertAt(page.fileId, opened, newId(), [['/container']]);
    }
    return { id };
  }

  /** update(site, address, id, { rows, variants, type }): a component's rows (without its name row) written again. */
  async function update(site, address, id, { rows, variants = [], type }) {
    const { page } = pageAt(site, address);
    const block = (await pages.blocks(page.fileId)).blocks.find((b) => b.id === id);
    if (!block) throw notFound(`component ${id}`);
    await pages.update(page.fileId, id, [[nameOf(type || block.type, variants)], ...rows.map(withoutEmptyEnd)]);
  }

  /** remove(site, address, id): a component's table out of the Doc; a page container's two markers, what it held kept in its place. */
  async function remove(site, address, id) {
    const { page } = pageAt(site, address);
    if (!(await pages.has(page.fileId, id))) throw notFound(`component ${id}`);
    const closing = site.context.settings.containerMode === 'nested' ? closingOf((await pages.identified(page.fileId)).blocks, id) : null;
    if (closing) await pages.remove(page.fileId, closing.id);
    await pages.remove(page.fileId, id);
  }

  /** move(site, address, id, { container, index }): a component elsewhere, rebuilt from its rows with the same id. */
  async function move(site, address, id, { container, index = 0 }) {
    const { page, settingsEntry } = pageAt(site, address);
    const block = (await pages.identified(page.fileId)).blocks.find((b) => b.id === id);
    if (!block || block.single) throw notFound(`component ${id}`);
    const rows = [[nameOf(block.type, block.variants)], ...block.rows.map((row) => row.map(cellValue))];
    await pages.remove(page.fileId, id);
    const { blocks } = await pages.blocks(page.fileId);
    const target = containerOf(splitOf(site, page, blocks, await propertiesOf(site, page, settingsEntry)), container);
    await pages.insertAt(page.fileId, target.anchor(index), id, rows);
  }

  /** The settings Sheet of a page or fragment, made beside its tree's mirror when it has none -> entry */
  async function ensureSettings(site, { folderKey, path, docId, existing }) {
    if (existing) return existing;
    const parts = path.split('/');
    const { id } = await drive.createFile({ folder: site.siteMap.folders.content, path: [folderKey, ...parts.slice(0, -1)], name: parts[parts.length - 1], kind: 'sheet' });
    await drive.setSheetTabs(id, { properties: [['key', 'value'], ['doc_id', docId]], layout: [['component_type', 'component_id']] }, { replaceFirst: true });
    return { fileId: id };
  }

  /** layout(site, address, id, values): a component's spans and settings in the page's settings. */
  async function layout(site, address, id, values) {
    const { page, settingsEntry } = pageAt(site, address);
    const block = (await pages.blocks(page.fileId)).blocks.find((b) => b.id === id);
    if (!block) throw notFound(`component ${id}`);
    const entry = await ensureSettings(site, { folderKey: page.fragment ? 'fragment-settings' : 'page-settings', path: page.path, docId: page.fileId, existing: settingsEntry });
    const tabs = await drive.getSheet(entry.fileId);
    await drive.setSheetTabs(entry.fileId, { layout: withLayoutRow(tabs.layout, { id, type: block.single ? 'container' : block.type, ...values }, site.context.breakpoints) });
  }

  /** properties(site, address, values): keys of the page's properties; an empty value removes its key. */
  async function properties(site, address, values) {
    const { page, settingsEntry } = pageAt(site, address);
    notForFragment(page);
    const entry = await ensureSettings(site, { folderKey: 'page-settings', path: page.path, docId: page.fileId, existing: settingsEntry });
    const tabs = await drive.getSheet(entry.fileId);
    await drive.setSheetTabs(entry.fileId, { properties: withKeys(tabs.properties, { ...values, doc_id: page.fileId }) });
  }

  // a site with pages has a folder per language or none: its first other language, or its last one taken away,
  // would leave every page in the wrong place, unpublished or published as the main language's
  function languagesKept(site, values) {
    if (!('other_languages' in values || 'default_language' in values) || !site.siteMap.pages.length) return;
    const now = site.context.settings;
    const main = 'default_language' in values ? values.default_language : now.defaultLanguage;
    const others = 'other_languages' in values ? values.other_languages : now.otherLanguages.join(', ');
    const next = readSettings({ site: [['key', 'value'], ['default_language', main], ['other_languages', others]] }).settings.multilingual;
    if (next && !now.multilingual) throw refused('first_language');
    if (!next && now.multilingual) throw refused('last_language');
  }

  /** siteSettings(site, values): keys of conf/site, each checked; an empty value removes its key (its default again). */
  async function siteSettings(site, values) {
    const bad = Object.entries(values).find(([key, value]) => !validSetting(key, value));
    if (bad) throw refused('invalid_setting', { key: bad[0] });
    languagesKept(site, values);
    let fileId = site.siteMap.settings?.fileId;
    if (!fileId) {
      fileId = (await drive.createFile({ folder: site.siteMap.folders.conf, path: [], name: 'site', kind: 'sheet' })).id;
      await drive.setSheetTabs(fileId, { site: [['key', 'value']] }, { replaceFirst: true });
    }
    const tabs = await drive.getSheet(fileId);
    await drive.setSheetTabs(fileId, { site: withKeys(tabs.site || [['key', 'value']], values) });
  }

  // the tags as content/tags has them now (not as the interface last read them), and writing them back whole
  async function currentTags(site) {
    const languages = site.context.languages.languages.map((l) => l.tag);
    const fileId = site.siteMap.tags?.fileId || null;
    const tabs = fileId ? await drive.getSheet(fileId) : {};
    return { fileId, languages, tags: tagTaxonomy(tabs, languages).taxonomy.tags };
  }
  async function writeTags(site, { fileId, languages, tags }) {
    const rows = taxonomyRows(tags, languages);
    if (fileId) return drive.setSheetTabs(fileId, { tags: rows });
    const made = await drive.createFile({ folder: site.siteMap.folders.content, path: [], name: 'tags', kind: 'sheet' });
    return drive.setSheetTabs(made.id, { tags: rows }, { replaceFirst: true });
  }

  /**
   * saveTag(site, { tag: { key, title, titles }, created }): one tag of the site written into content/tags (made
   * when missing), the others as they are there; a new one takes a slug no tag has
   */
  async function saveTag(site, { tag = {}, created = false }) {
    const key = tagKey(tag.key);
    if (!key) throw refused('invalid_tag', { tag: tag.key });
    const now = await currentTags(site);
    const had = now.tags.some((t) => t.key === key);
    if (created && had) throw refused('exists', { tag: key });
    const value = { key, title: String(tag.title || '').trim() || key.split('/').pop(), titles: tag.titles || {} };
    await writeTags(site, { ...now, tags: [...now.tags.filter((t) => t.key !== key), value] });
  }

  /**
   * savePolicy(site, { name, allowed }): a policy (the components a container may take) written into conf/policies,
   * made when missing; one of the same name is replaced
   */
  async function savePolicy(site, { name, allowed = [] }) {
    const key = slugify(name);
    if (!key) throw refused('invalid_name');
    const types = [...new Set(allowed.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
    if (!types.length) throw refused('invalid_setting', { key: 'allowed' });
    const unknown = types.find((t) => !site.context.componentTypes.includes(t) && t !== 'container' && t !== 'fragment');
    if (unknown) throw refused('unknown_component', { type: unknown });
    const row = [key, types.join(', ')];
    let fileId = site.siteMap.policies?.fileId;
    if (!fileId) {
      fileId = (await drive.createFile({ folder: site.siteMap.folders.conf, path: [], name: 'policies', kind: 'sheet' })).id;
      return drive.setSheetTabs(fileId, { policies: [['policy', 'allowed'], row] }, { replaceFirst: true });
    }
    const tabs = await drive.getSheet(fileId);
    const [tab, rows] = Object.entries(tabs)[0] || ['policies', [['policy', 'allowed']]];
    const at = rows.findIndex((r, i) => i > 0 && slugify(r[0] || '') === key);
    const next = at > 0 ? rows.map((r, i) => (i === at ? row : r)) : [...rows, row];
    await drive.setSheetTabs(fileId, { [tab]: next });
  }

  /** deleteTag(site, { key }): a tag and the ones under it out of content/tags; pages keep naming them */
  async function deleteTag(site, { key }) {
    const now = await currentTags(site);
    const gone = (t) => tagMatches(t.key, tagKey(key));
    if (!now.tags.some(gone)) throw notFound(`tag ${key}`);
    await writeTags(site, { ...now, tags: now.tags.filter((t) => !gone(t)) });
  }

  // where a page goes under another, by the name the author gave it
  const newPlace = (site, parent, name) => {
    const slug = slugify(name);
    if (!slug) throw refused('invalid_name');
    const { page: under } = pageAt(site, parent);
    notForFragment(under);
    const address = `${under.address}${slug}/`;
    if (address === `${SERVICE_PATH}/`) throw refused('invalid_name');
    return { slug, dir: under.path.split('/').slice(0, under.slug === 'index' ? -1 : undefined), address };
  };

  /**
   * createPage(site, { parent, name, template, title }) -> { address }: a Doc under the parent
   * page, with a marker for each editable container of its template and the title in the first.
   */
  async function createPage(site, { parent, name, template: templateName, title }) {
    const { slug, dir, address } = newPlace(site, parent, name);
    const template = site.context.templates[templateName];
    if (!template) throw notFound(`template ${templateName}`);
    await makePage(site, { dir, slug, template, title: title || name });
    return { address };
  }

  /**
   * createMissingPage(site, address) -> { address }: a hole of the page tree filled (a language's
   * home, a page above others), as the same page of the main language when there is one: its
   * title and template. Its own parent must be there: a tree is filled from the top.
   */
  async function createMissingPage(site, address) {
    const hole = missingPages(site.context).find((m) => m.address === address);
    if (!hole) throw site.context.languages.pages.some((p) => p.address === address) ? refused(EXISTS) : notFound(`missing page ${address}`);
    const language = site.context.languages.languages.find((l) => l.tag === hole.language);
    const parts = address.slice(language.prefix.length).split('/').filter(Boolean);
    const above = `${language.prefix}${parts.slice(0, -1).map((p) => `${p}/`).join('')}`;
    if (parts.length && missingPages(site.context).some((m) => m.address === above)) throw refused('missing_parent', { parent: above });
    const like = hole.like ? await sameAs(site, hole.like) : null;
    const local = { local: `/${parts.map((p) => `${p}/`).join('')}` };
    const template = like ? like.template : templateFor(site.context, local, {}).template;
    const dir = [...language.prefix.split('/').filter(Boolean), ...parts];
    await makePage(site, { dir, slug: 'index', template, title: like ? like.title : parts[parts.length - 1] || language.name });
    return { address };
  }

  // the title and template of a page, for another made like it
  async function sameAs(site, address) {
    const { page, settingsEntry } = pageAt(site, address);
    const [parsed, tabs] = await Promise.all([pages.blocks(page.fileId), settingsEntry ? drive.getSheet(settingsEntry.fileId) : {}]);
    const { properties } = pageSettings(tabs, site.context.breakpoints);
    return { title: parsed.title || page.slug, template: templateFor(site.context, page, properties).template };
  }

  // a page's Doc, with a marker for each editable container of its template and the title in the first, and its settings
  async function makePage(site, { dir, slug, template, title }) {
    const { id } = await pages.create({ folder: site.siteMap.folders.pages, path: dir, name: slug });
    const nested = site.context.settings.containerMode === 'nested';
    const items = editableContainers(template).flatMap((c, i) => [{ marker: c }, ...(i === 0 ? [{ title }] : []), ...(nested ? [{ marker: `/${c}` }] : [])]);
    for (const item of items) await pages.append(id, item);
    const path = [...dir, slug].join('/');
    const entry = await ensureSettings(site, { folderKey: 'page-settings', path, docId: id, existing: null });
    await drive.setSheetTabs(entry.fileId, { properties: withKeys([['key', 'value'], ['doc_id', id]], { template: template.name }) });
  }

  // a page with pages inside moves and goes with them: one at a time it leaves them behind
  const HAS_CHILDREN = 'has_children';
  const EXISTS = 'exists';
  const leaf = (site, page) => {
    const folder = page.slug === 'index' ? page.path.split('/').slice(0, -1).join('/') : page.path;
    const inside = site.siteMap.pages.some((p) => p.path !== page.path && p.path.startsWith(`${folder}/`) && (folder || p.path.includes('/')));
    if (inside || page.path === 'index' || /^[^/]+\/index$/.test(page.path) && site.context.languages.multilingual) throw refused(HAS_CHILDREN);
  };
  // where a moved or copied page goes, where no page is yet
  const placeOf = (site, parent, name) => {
    const place = newPlace(site, parent, name);
    if (site.context.languages.pages.some((p) => p.address === place.address)) throw refused(EXISTS);
    return place;
  };
  const settingsPlace = (site, dir) => ({ folder: site.siteMap.folders.content, path: ['page-settings', ...dir] });

  /** movePage(site, address, { parent, name }): the page and its settings under another page, by a new name. */
  async function movePage(site, address, { parent, name }) {
    const { page, settingsEntry } = pageAt(site, address);
    notForFragment(page);
    leaf(site, page);
    const { slug, dir, address: to } = placeOf(site, parent, name);
    await drive.moveFile(page.fileId, { folder: site.siteMap.folders.pages, path: dir, name: slug });
    if (settingsEntry) await drive.moveFile(settingsEntry.fileId, { ...settingsPlace(site, dir), name: slug });
    // the items shown under it go along
    const language = site.context.languages.languageOf(page);
    await items.followParent(site, page.local, `/${to.slice(language.prefix.length)}`);
    return { address: to };
  }

  // the page's Doc and settings copied to dir/slug, the copied settings naming the new Doc
  async function copyTo(site, { page, settingsEntry }, { dir, slug }) {
    const { id } = await drive.copyFile(page.fileId, site.siteMap.folders.pages, dir, slug);
    if (settingsEntry) {
      const copy = await drive.copyFile(settingsEntry.fileId, site.siteMap.folders.content, ['page-settings', ...dir], slug);
      const tabs = await drive.getSheet(copy.id);
      await drive.setSheetTabs(copy.id, { properties: withKeys(tabs.properties || [['key', 'value']], { doc_id: id }) });
    }
    return id;
  }

  // a translated copy's links to fragments of the language it came from point to the same fragments in its own, where
  // those exist (a fragment named, not linked, already follows the page's language)
  async function relinkFragments(site, fileId, from, to) {
    const languages = site.context.languages;
    const folderOf = (tag) => languages.languages.find((l) => l.tag === tag).folder;
    const keyOf = Object.fromEntries(Object.entries(site.siteMap.fragments).map(([key, entry]) => [entry.fileId, key]));
    const doc = await pages.blocks(fileId);
    for (const block of doc.blocks.filter((b) => b.type === 'fragment' && b.ref && b.id)) {
      const key = keyOf[block.ref];
      if (!key || !key.startsWith(`${folderOf(from)}/`)) continue;
      const target = site.siteMap.fragments[`${folderOf(to)}/${key.slice(folderOf(from).length + 1)}`];
      if (!target) continue;
      const text = block.rows[0]?.[0]?.text || key;
      await pages.fill(fileId, block.id, [[nameOf('fragment', block.variants)], [{ kind: 'link', text, href: pages.linkTo(target.fileId) }]]);
    }
  }

  /** copyPage(site, address, { parent, name }): a copy of the page and its settings, which name the new Doc. */
  async function copyPage(site, address, { parent, name }) {
    const found = pageAt(site, address);
    notForFragment(found.page);
    const { slug, dir, address: to } = placeOf(site, parent, name);
    await copyTo(site, found, { dir, slug });
    return { address: to };
  }

  /**
   * translatePage(site, address, language) -> { address }: the page made in another language at
   * the same place of its tree (/en/a/b/ -> /es/a/b/), a copy of it to translate there. The page
   * above it must be there already: a tree is filled from the top.
   */
  async function translatePage(site, address, tag) {
    const found = pageAt(site, address);
    if (found.page.fragment) return translateFragment(site, found, tag);
    notForFragment(found.page);
    const l = site.context.languages;
    const language = l.languages.find((x) => x.tag === tag);
    if (!l.multilingual || !language || language.tag === found.page.language) throw notFound(`language ${tag}`);
    const parts = found.page.local.split('/').filter(Boolean);
    const to = `${language.prefix}${parts.map((p) => `${p}/`).join('')}`;
    if (l.pages.some((p) => p.address === to)) throw refused(EXISTS);
    if (!parts.length) {
      const id = await copyTo(site, found, { dir: language.prefix.split('/').filter(Boolean), slug: 'index' });
      await relinkFragments(site, id, found.page.language, tag);
      return { address: to };
    }
    const above = `${language.prefix}${parts.slice(0, -1).map((p) => `${p}/`).join('')}`;
    if (!l.pages.some((p) => p.address === above)) throw refused('missing_parent', { parent: above });
    const { slug, dir } = placeOf(site, above, parts[parts.length - 1]);
    // the page of a folder stays the page of one
    const id = await copyTo(site, found, found.page.slug === 'index' ? { dir: [...dir, slug], slug: 'index' } : { dir, slug });
    await relinkFragments(site, id, found.page.language, tag);
    return { address: to };
  }

  // a fragment in another language: a copy in that language's folder of fragments (made when
  // missing), with its settings, to translate there
  async function translateFragment(site, { page }, tag) {
    const l = site.context.languages;
    const language = l.languages.find((x) => x.tag === tag);
    const [first, ...rest] = page.fragment.split('/');
    const from = l.languages.find((x) => x.folder === first);
    if (!l.multilingual || !language || (from && from.tag === tag)) throw notFound(`language ${tag}`);
    const name = from ? rest : [first, ...rest];
    const key = [language.folder, ...name].join('/');
    if (site.siteMap.fragments[key]) throw refused(EXISTS);
    const dir = [language.folder, ...name.slice(0, -1)];
    const slug = name[name.length - 1];
    const { id } = await drive.copyFile(page.fileId, site.siteMap.folders.content, ['fragments', ...dir], slug);
    const settings = site.siteMap.fragmentSettings[page.fragment];
    if (settings) {
      const copy = await drive.copyFile(settings.fileId, site.siteMap.folders.content, ['fragment-settings', ...dir], slug);
      const tabs = await drive.getSheet(copy.id);
      await drive.setSheetTabs(copy.id, { properties: withKeys(tabs.properties || [['key', 'value']], { doc_id: id }) });
    }
    return { address: `fragment:${key}` };
  }

  /** deletePage(site, address): the page and its settings to Drive's trash, where they can still be brought back. */
  async function deletePage(site, address) {
    const { page, settingsEntry } = pageAt(site, address);
    notForFragment(page);
    leaf(site, page);
    await drive.trashFile(page.fileId);
    if (settingsEntry) await drive.trashFile(settingsEntry.fileId);
  }

  // a folder of content/assets by its path ('' is the folder itself, made when it is missing)
  const assetPlace = (site, path) => {
    if (path) {
      const entry = (site.siteMap.assetFolders || []).find((f) => f.path === path);
      if (!entry) throw notFound(`asset folder ${path}`);
      return { folder: entry.id, path: [] };
    }
    return site.siteMap.folders.assets ? { folder: site.siteMap.folders.assets, path: [] } : { folder: site.siteMap.folders.content, path: ['assets'] };
  };
  const fileName = (name) => {
    const clean = String(name || '').trim();
    if (!clean || /[\\/]/.test(clean) || clean.startsWith('.') || !slugify(clean.replace(/\.[a-z0-9]+$/i, ''))) throw refused('invalid_name');
    return clean;
  };

  /** createAssetFolder(site, { parent, name }): a folder of assets inside another (or at the top). */
  async function createAssetFolder(site, { parent = '', name }) {
    const clean = fileName(name);
    const path = [parent, slugify(clean)].filter(Boolean).join('/');
    if ((site.siteMap.assetFolders || []).some((f) => f.path === path)) throw refused(EXISTS);
    await drive.createFolder({ ...assetPlace(site, parent), name: clean });
    return { path };
  }

  // a folder of content/fragments by its path ('' is content/fragments, made when missing)
  const fragmentPlace = (site, path) => {
    if (!path) return { folder: site.siteMap.folders.content, path: ['fragments'] };
    const entry = (site.siteMap.fragmentFolders || []).find((f) => f.path === path);
    if (!entry) throw notFound(`fragment folder ${path}`);
    return { folder: entry.id, path: [] };
  };

  /** createFragmentFolder(site, { parent, name }) -> { path }: a folder of fragments, its name a slug (a language's is its tag) */
  async function createFragmentFolder(site, { parent = '', name }) {
    const slug = slugify(name);
    if (!slug) throw refused('invalid_name');
    const path = [parent, slug].filter(Boolean).join('/');
    if ((site.siteMap.fragmentFolders || []).some((f) => f.path === path)) throw refused(EXISTS);
    await drive.createFolder({ ...fragmentPlace(site, parent), name: slug });
    return { path };
  }

  /** createFragment(site, { folder, name }) -> { key }: an empty fragment Doc in a folder of fragments */
  async function createFragment(site, { folder = '', name }) {
    const slug = slugify(name);
    if (!slug) throw refused('invalid_name');
    const key = [folder, slug].filter(Boolean).join('/');
    if (site.siteMap.fragments[key]) throw refused(EXISTS);
    await pages.create({ ...fragmentPlace(site, folder), name: slug });
    return { key };
  }

  /** deleteFragment(site, { key }): the fragment and its settings to Drive's trash, where they can be brought back */
  async function deleteFragment(site, { key }) {
    const entry = site.siteMap.fragments[key];
    if (!entry) throw notFound(`fragment ${key}`);
    await drive.trashFile(entry.fileId);
    const settings = site.siteMap.fragmentSettings[key];
    if (settings) await drive.trashFile(settings.fileId);
  }

  /** deleteAsset(site, { path }): a file of the assets to the trash; pages still showing it warn at the build. */
  async function deleteAsset(site, { path }) {
    const entry = site.siteMap.assets[path];
    if (!entry) throw notFound(`asset ${path}`);
    await drive.trashFile(entry.fileId);
  }

  /** uploadAsset(site, { folder, name, mimeType, data }): a file the author sent (base64), into a folder of assets. */
  async function uploadAsset(site, { folder = '', name, mimeType, data }) {
    const clean = fileName(name);
    const bytes = Buffer.from(String(data || ''), 'base64');
    if (bytes.length > MAX_UPLOAD_BYTES) throw refused('too_large');
    const place = assetPlace(site, folder);
    const path = [folder, slugify(clean.replace(/\.[a-z0-9]+$/i, ''))].filter(Boolean).join('/');
    if (site.siteMap.assets[path]) throw refused(EXISTS);
    await drive.uploadFile({ ...place, name: clean, mimeType: mimeType || 'application/octet-stream', bytes });
    return { path };
  }

  const templateEntry = (site, name) => {
    const t = site.context.templates[name];
    if (!t) throw notFound(`template ${name}`);
    return t;
  };

  /** saveStructure(site, name, nodes): a template's structure written as it is in the interface. */
  async function saveStructure(site, name, nodes) {
    const t = templateEntry(site, name);
    await drive.setSheetTabs(t.fileId, { structure: structureRows(nodes) });
  }

  /** templateModels(site, name, models): the content models whose items may be pages under pages of this template. */
  async function templateModels(site, name, models = []) {
    const t = templateEntry(site, name);
    const names = [...new Set(models.map((m) => String(m).trim().toLowerCase()).filter(Boolean))];
    const unknown = names.find((m) => !site.context.models?.[m]);
    if (unknown) throw notFound(`model ${unknown}`);
    const tabs = await drive.getSheet(t.fileId);
    await drive.setSheetTabs(t.fileId, { template: withKeys(tabs.template, { allowed_models: names.join(', ') }) });
  }

  /** templateLayout(site, name, id, values): the spans of a component of a template's structure. */
  async function templateLayout(site, name, id, values) {
    const t = templateEntry(site, name);
    const node = t.structure.find((n) => n.id === id);
    if (!node) throw notFound(`component ${id}`);
    const tabs = await drive.getSheet(t.fileId);
    await drive.setSheetTabs(t.fileId, { layout: withLayoutRow(tabs.layout, { id, type: node.type, ...values }, site.context.breakpoints) });
  }

  /**
   * fix(site, address, { kind, name, start }): applies one fix the checker offered (doc-check.js):
   * a marker removed, renamed, inserted (at the end, or before the block at `start`) or closed.
   */
  async function fix(site, address, { kind, name, start }) {
    const { page } = pageAt(site, address);
    if (!FIXES.includes(kind)) throw refused('unknown_fix', { kind });
    const done = await pages.fix(page.fileId, { kind, name, start }, { nested: site.context.settings.containerMode === 'nested' });
    if (!done) throw notFound(`block at ${start}`);
  }

  /**
   * identify(site, address): names the page's unnamed tables and the text between them (a range around its
   * paragraphs, short of the Doc's last newline), so each has its identity and can be laid out.
   */
  async function identify(site, address) {
    const { page } = pageAt(site, address);
    await pages.nameTexts(page.fileId);
  }

  /**
   * saveCollection(site, { key, labels, rows }): a collection (content/data) written whole from
   * the console's table, in its own file: a Sheet's first tab, or its JSON with types kept.
   */
  async function saveCollection(site, { key, labels, rows }) {
    const file = await collectionFile(site, key);
    const out = fileOf(file, { labels, rows });
    if (out.tabs) await drive.setSheetTabs(file.entry.fileId, out.tabs);
    else await drive.setText(file.entry.fileId, out.text);
  }

  /**
   * createCollection(site, { name, columns }) -> { key }: a collection with no rows yet, its
   * columns the ones given; on a site with languages, in every language (its translation to fill).
   */
  async function createCollection(site, { name, columns }) {
    const file = slugify(name || '');
    if (!file) throw refused('invalid_name');
    const { labels } = checkTable({ labels: Array.isArray(columns) ? columns.map((c) => String(c).trim()) : columns, rows: [] });
    const l = site.context.languages;
    const keys = l.languages.map((x) => ({ key: l.dataKey(file, x.tag), path: l.multilingual ? [x.folder] : [] }));
    if (keys.some((k) => site.siteMap.data?.[k.key])) throw refused('exists');
    const { data, content } = site.siteMap.folders;
    for (const k of keys) await newCollection({ folder: data || content, path: data ? k.path : ['data', ...k.path], name: file, labels });
    return { key: keys[0].key };
  }

  /** deleteCollection(site, { key }): a collection to the trash, in every language of the site. */
  async function deleteCollection(site, { key }) {
    const name = String(key || '').split('/').pop();
    const l = site.context.languages;
    const entries = l.languages.map((x) => site.siteMap.data?.[l.dataKey(name, x.tag)]).filter(Boolean);
    if (!entries.length) throw notFound(`collection ${key}`);
    for (const entry of entries) await drive.trashFile(entry.fileId);
  }

  /** updateText(site, address, id, paragraphs): a page's run of text (named by identify) written again. */
  async function updateText(site, address, id, paragraphs) {
    const { page } = pageAt(site, address);
    if (!Array.isArray(paragraphs) || !paragraphs.every(wellFormed)) throw Object.assign(new Error('paragraphs'), { code: BAD_TEXT });
    if (!(await pages.text(page.fileId, id, paragraphs))) throw notFound(`text ${id}`);
  }

  return { ...items, ...models, ...templates, modelFromCollection, templateModels, updateText, createCollection, saveCollection, deleteCollection, createFragmentFolder, createFragment, deleteFragment, saveTag, deleteTag, savePolicy, fix, identify, insert, update, remove, move, layout, properties, siteSettings, createPage, createMissingPage, translatePage, movePage, copyPage, deletePage, createAssetFolder, uploadAsset, deleteAsset, saveStructure, templateLayout };
}

// the closing marker of a page container (nested mode), past the containers opened inside it
function closingOf(blocks, id) {
  const at = blocks.findIndex((b) => b.id === id);
  if (blocks[at].type !== 'container' || !blocks[at].single) return null;
  let depth = 0;
  return blocks.slice(at).filter((b) => b.single).find((b) => {
    depth += b.label.trim().toLowerCase() === '/container' ? -1 : b.type === 'container' ? 1 : 0;
    return depth === 0;
  });
}

module.exports = { createAuthorWrites, exampleValue, cellValue };
