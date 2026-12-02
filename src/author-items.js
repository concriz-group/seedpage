'use strict';

/**
 * Items of content models in the author interface (specs/037-content-types): what the
 * console shows of the models and their items, and the item operations (create, save,
 * move, delete). An item is written as one table named after its model, a `field | value`
 * row per field in the model's order, through the same page writer as components
 * (doc-pages.js in a Google Doc, files-pages.js in a file).
 *
 * Values the console sends: a string for text, date, datetime, number, yes/no, choice and
 * tags (or a list); paragraphs ([{ text, style?, bold?, bullet?, href? }]) for rich text;
 * { text, href } for a link and for an image of the site's (a link to it, as components
 * write one); null keeps what the cell has (a Doc's own image).
 */

const { slugify } = require('./doc-content');
const { labelIn } = require('./model-sheet');
const { placeOf } = require('./item-pages');
const { itemValueError, parseItemValue, cellToValue } = require('../author/model');
const { notFound } = require('./author-read');

const refused = (code, fields = {}) => Object.assign(new Error(code), { code, ...fields });
const TEXTUAL = new Set(require('../author/model').TEXT_TYPES);

/**
 * modelsInfo(context) -> this site's models as the console lists and edits them, labels in
 * the site's main language (`labels`: per language, as written). Another site's models
 * shown here are that site's to change.
 */
function modelsInfo(context) {
  const main = context.languages.languages[0].tag;
  return Object.entries(context.models || {}).filter(([key]) => !key.includes(':')).map(([, m]) => ({
    name: m.name,
    label: labelIn(m, main),
    base: m.label,
    labels: m.labels,
    template: m.template,
    roles: m.roles,
    fields: m.fields.map((f) => ({ name: f.name, type: f.type, label: labelIn(f, main), base: f.label, labels: f.labels, required: f.required, translated: f.translated, options: f.options })),
    channels: m.channels.map((c) => ({ site: c.site, parent: c.parent, canonical: c.canonical })),
  }));
}

/** The value of an item's title field, read from its file ('' when it has none). */
async function titleOf(store, item, model) {
  const field = model?.roles.title;
  if (!field) return '';
  const parsed = await store.page(item.fileId).catch(() => ({ blocks: [] }));
  const table = parsed.blocks.find((b) => b.type === model.name) || parsed.blocks.find((b) => b.type !== 'text');
  const row = (table?.rows || []).find((r) => slugify(String(r[0]?.text || '')) === slugify(field));
  return String(row?.[1]?.text || '').trim();
}

/**
 * itemsInfo(site) -> every item: where it is, its model and group folder, its title, and its
 * page's address (null: none here); `key` is the same in every language.
 */
async function itemsInfo({ store, siteMap, context }) {
  const pages = new Map(context.languages.pages.filter((p) => p.item).map((p) => [p.fileId, p]));
  const multilingual = context.languages.multilingual;
  return Promise.all((siteMap.items || []).map(async (item) => {
    const place = placeOf(item.path, multilingual);
    const language = multilingual ? context.languages.languages.find((l) => l.folder === place.language)?.tag || null : context.languages.languages[0].tag;
    const title = await titleOf(store, item, context.models?.[place.model]);
    return { id: item.fileId, path: item.path, key: [place.model, place.folder, item.slug].filter(Boolean).join('/'), slug: item.slug, title: title || item.slug, model: place.model, folder: place.folder, language, modified: item.modifiedTime || null, address: pages.get(item.fileId)?.address || null };
  }));
}

const itemAt = (site, id) => {
  const item = (site.siteMap.items || []).find((i) => i.fileId === id);
  if (!item) throw notFound(`item ${id}`);
  const place = placeOf(item.path, site.context.languages.multilingual);
  const model = site.context.models[place.model];
  if (!model) throw notFound(`model ${place.model}`);
  return { item, place, model };
};

/** A cell as the console's value for a field of a type. */
function consoleValue(field, cell) {
  if (field.type === 'image') return cell?.kind === 'image' ? { image: cell.src, alt: cell.alt || '' } : cell?.kind === 'link' ? { text: cell.text, href: cell.href } : null;
  if (field.type === 'link') return cell?.kind === 'link' ? { text: cell.text, href: cell.href } : { text: '', href: cell?.kind === 'richtext' ? cell.text.trim() : '' };
  if (field.type === 'richtext') return cellToValue(cell).paragraphs;
  return cell && cell.kind !== 'empty' && cell.kind !== 'image' ? String(cell.text || '').trim() : '';
}

/** itemInfo(site, id) -> { id, model, path, folder, values, address, canWrite } */
async function itemInfo(site, id) {
  const { item, place, model } = itemAt(site, id);
  const parsed = await site.store.page(item.fileId);
  const table = parsed.blocks.find((b) => b.type === model.name) || parsed.blocks.find((b) => b.type !== 'text');
  const cells = new Map((table?.rows || []).map((row) => [slugify(String(row[0]?.text || '')), row[1]]));
  const values = Object.fromEntries(model.fields.map((f) => [f.name, consoleValue(f, cells.get(slugify(f.name)))]));
  const page = site.context.languages.pages.find((p) => p.fileId === id);
  return { id, model: model.name, path: item.path, folder: place.folder, slug: item.slug, values, address: page ? page.address : null, canWrite: site.store.writable !== false };
}

const textOf = (value) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));
const emptyParagraphs = (value) => !Array.isArray(value) || !value.some((p) => String(p?.text || '').trim());

/** The first value the model refuses: { field, error }, or null. */
function refusalOf(model, values) {
  for (const field of model.fields) {
    const value = values[field.name];
    if (TEXTUAL.has(field.type)) {
      const error = itemValueError(field, textOf(value));
      if (error) return { field: field.name, error };
    } else if (field.required && value !== null && value !== undefined) {
      const empty = field.type === 'richtext' ? emptyParagraphs(value) : !String(value.href || value.image || '').trim();
      if (empty) return { field: field.name, error: 'required' };
    } else if (field.required && value === undefined) return { field: field.name, error: 'required' };
  }
  return null;
}

/** The first `item` field naming no item of its model: { field, error: 'item' }, or null. */
function missingReference(site, model, values) {
  for (const field of model.fields.filter((f) => f.type === 'item')) {
    const slug = parseItemValue(field, textOf(values[field.name])).value;
    const target = (field.options[0] || '').toLowerCase();
    const there = (site.siteMap.items || []).some((i) => i.slug === slug && placeOf(i.path, site.context.languages.multilingual).model === target);
    if (slug && !there) return { field: field.name, error: 'item' };
  }
  return null;
}

/** The item's rows: its name row, then a `field | value` row per field, in the model's order. */
function rowsOf(model, values, kept = {}) {
  const cellOf = (field) => {
    const value = values[field.name];
    if (value === null) return field.name in kept ? kept[field.name] : '';
    // another item is written by its name, however it was given (an address, a title's slug)
    if (field.type === 'item') return parseItemValue(field, textOf(value)).value || '';
    if (TEXTUAL.has(field.type)) return textOf(value).trim();
    if (field.type === 'richtext') return (value || []).map((p) => ({ ...p, text: String(p.text || '') }));
    if (value?.image) return { image: value.image };
    return value && (value.href || value.text) ? { text: value.text || value.href, href: value.href } : '';
  };
  return [[model.name], ...model.fields.map((f) => [f.name, cellOf(f)])];
}

/**
 * createItemWrites({ drive, pages, newId }) -> { createItem, saveItem, moveItem, deleteItem }
 * drive: the Drive contract (drive-client.js; files-drive.js on a folder); pages: the page writer.
 */
function createItemWrites({ drive, pages, newId }) {
  // a written cell as it writes back (author-write.js), read when it is needed: that module makes these writes
  const { cellValue } = require('./author-write');
  const check = (site, model, values) => {
    const wrong = refusalOf(model, values) || missingReference(site, model, values);
    if (wrong) throw refused(wrong.error === 'required' ? 'item_missing_required' : 'invalid_item_value', wrong);
  };
  // where an item of a model goes: items/<model>/<folder> (items/<language>/<model>/... with languages)
  const placeFor = (site, model, folder, language) => {
    const l = site.context.languages;
    const lang = l.multilingual ? l.languages.find((x) => x.tag === language) || l.languages[0] : null;
    const groups = String(folder || '').split('/').map(slugify).filter(Boolean);
    return { folder: site.siteMap.folders.content, path: ['items', ...(lang ? [lang.folder] : []), model.name, ...groups] };
  };

  /** createItem(site, { model, folder, name, values, language }) -> { id, path } */
  async function createItem(site, { model: name, folder = '', name: title, values = {}, language = null }) {
    const model = site.context.models[name];
    if (!model) throw notFound(`model ${name}`);
    const slug = slugify(title || '');
    if (!slug) throw refused('invalid_name');
    check(site, model, values);
    const place = placeFor(site, model, folder, language);
    const path = [...place.path.slice(1), slug].join('/');
    if ((site.siteMap.items || []).some((i) => i.path === path)) throw refused('exists');
    const { id } = await pages.create({ ...place, name: slug });
    await pages.insertAt(id, null, newId(), rowsOf(model, values));
    return { id, path };
  }

  /** saveItem(site, { id, values }): the item's table written again; a field left out keeps its value */
  async function saveItem(site, { id, values = {} }) {
    const { item, model } = itemAt(site, id);
    const { blocks } = await pages.identified(item.fileId);
    const table = blocks.find((b) => b.type === model.name) || blocks.find((b) => b.type !== 'text');
    // a Doc's own image stays in its cell (null); everything else is written again as it is
    const kept = Object.fromEntries(model.fields.map((f) => {
      const row = (table?.rows || []).find((r) => slugify(String(r[0]?.text || '')) === slugify(f.name));
      return [f.name, row?.[1]?.kind === 'image' ? null : row ? cellValue(row[1]) : ''];
    }));
    const merged = Object.fromEntries(model.fields.map((f) => [f.name, f.name in values ? values[f.name] : null]));
    const asConsole = Object.fromEntries(model.fields.map((f) => [f.name, merged[f.name] === null ? consoleOf(f, kept[f.name]) : merged[f.name]]));
    check(site, model, asConsole);
    if (table?.id) await pages.update(item.fileId, table.id, rowsOf(model, merged, kept));
    else await pages.insertAt(item.fileId, null, newId(), rowsOf(model, merged, kept));
  }

  /** moveItem(site, { id, folder }): to another group folder of its model */
  async function moveItem(site, { id, folder = '' }) {
    const { item, place, model } = itemAt(site, id);
    const language = site.context.languages.languages.find((l) => l.folder === place.language)?.tag || null;
    await drive.moveFile(item.fileId, { ...placeFor(site, model, folder, language), name: item.slug });
  }

  /**
   * translateItem(site, { id, language }) -> { id, path }: a copy of the item in another language's
   * folder at the same place, to translate there; its fields not translated stay the main language's
   */
  async function translateItem(site, { id, language: tag }) {
    const { item, place, model } = itemAt(site, id);
    const l = site.context.languages;
    const language = l.languages.find((x) => x.tag.toLowerCase() === String(tag || '').toLowerCase());
    if (!l.multilingual || !language || language.folder === place.language) throw notFound(`language ${tag}`);
    const to = placeFor(site, model, place.folder, language.tag);
    const path = [...to.path.slice(1), item.slug].join('/');
    if ((site.siteMap.items || []).some((i) => i.path === path)) throw refused('exists');
    const made = await drive.copyFile(item.fileId, to.folder, to.path, item.slug);
    return { id: made.id, path };
  }

  /** deleteItem(site, { id }): the item to Drive's trash (a folder site: its trash), where it can be brought back */
  async function deleteItem(site, { id }) {
    const { item } = itemAt(site, id);
    await drive.trashFile(item.fileId);
  }

  /**
   * followParent(site, from, to): a page moved or renamed takes its models' items along: each
   * channel under the page's old place (its address inside its language) names the new one.
   */
  async function followParent(site, from, to) {
    const bare = (local) => local.replace(/^\/|\/$/g, '');
    for (const model of Object.values(site.context.models || {})) {
      if (!model.channels.some((c) => c.site === null && c.parent === bare(from))) continue;
      const tabs = await drive.getSheet(model.fileId);
      const [head = [], ...rows] = tabs.channels || [];
      const at = head.map((h) => String(h).trim().toLowerCase());
      const siteColumn = at.indexOf('site');
      const parent = at.indexOf('parent');
      const moved = rows.map((row) => {
        const own = ['', 'self'].includes(String(row[siteColumn] ?? '').trim().toLowerCase());
        return own && bare(String(row[parent] ?? '').trim().toLowerCase()) === bare(from) ? row.map((cell, i) => (i === parent ? bare(to) : cell)) : row;
      });
      await drive.setSheetTabs(model.fileId, { ...tabs, channels: [head, ...moved] });
    }
  }

  return { createItem, saveItem, moveItem, translateItem, deleteItem, followParent };
}

/** A written cell value (cellValue) as the console's value, to check a field the save leaves as it is. */
function consoleOf(field, written) {
  if (written === null) return null;
  if (TEXTUAL.has(field.type)) return Array.isArray(written) ? written.map((p) => p.text).join(' ') : String(written?.text ?? written ?? '');
  if (field.type === 'richtext') return Array.isArray(written) ? written : written ? [{ text: String(written.text || written) }] : [];
  return written && typeof written === 'object' ? written : null;
}

module.exports = { modelsInfo, itemsInfo, itemInfo, createItemWrites, refusalOf };
