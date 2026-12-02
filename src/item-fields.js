'use strict';

/**
 * An item of a content model (specs/037-content-types): its file holds one table named
 * after the model, a `field | value` row per field. Its values are read with the model's
 * types; the rules for written values are the console's own (author/model.js), so a value
 * the form refuses is the value the build says is wrong.
 */

const { slugify } = require('./doc-content');
const { imageCell, assetImageFields } = require('./asset-names');
const { escapeHtml } = require('./html');
const { parseItemValue } = require('../author/model');

// rows an item may have besides its fields: the site whose address is its canonical one
const RESERVED = new Set(['canonical']);
const SITE_PATH = /^(https?:\/\/|\/)/;

const isEmpty = (value) => value === null || value === undefined || (Array.isArray(value) && !value.length);
const textOf = (cell) => (cell && cell.kind !== 'empty' && cell.kind !== 'image' ? String(cell.text || '').trim() : '');

/** A cell as the value of a field of a type: { value } or { error }. */
function valueOf(field, cell, assets) {
  if (!cell || cell.kind === 'empty') return { value: null };
  if (field.type === 'image') {
    if (cell.kind === 'image') return { value: cell };
    const shown = imageCell(cell.kind === 'link' ? cell.href : textOf(cell), cell.text || '', assets);
    return shown.kind === 'image' ? { value: shown } : { error: 'image' };
  }
  if (field.type === 'link') {
    if (cell.kind === 'link') return { value: cell };
    const href = textOf(cell);
    return SITE_PATH.test(href) ? { value: { kind: 'link', href, text: href } } : { error: 'link' };
  }
  if (field.type === 'richtext') {
    if (cell.kind === 'image') return { error: 'richtext' };
    if (cell.kind === 'link') return { value: { kind: 'richtext', text: cell.text, html: `<p><a href="${escapeHtml(cell.href)}">${escapeHtml(cell.text)}</a></p>` } };
    return { value: { kind: 'richtext', text: cell.text, html: cell.html } };
  }
  if (cell.kind === 'image') return { error: field.type };
  // another item: its name, written or as a link to its page
  if (field.type === 'item' && cell.kind === 'link') return parseItemValue(field, cell.href);
  return parseItemValue(field, textOf(cell));
}

/** A value as plain JSON (lists, data files, summaries): rich text as HTML, images and links as addresses. */
function jsonValue(field, value) {
  if (isEmpty(value)) return null;
  if (field.type === 'image') return value.src;
  if (field.type === 'link') return value.href;
  if (field.type === 'richtext') return value.html;
  return value;
}

/** The table of an item's file: the one named after its model, else its first. */
function itemTable(blocks, model) {
  const tables = (blocks || []).filter((b) => b.type !== 'text');
  return tables.find((b) => b.type === model.name) || tables.find((b) => !b.single) || null;
}

/** An item's file without its table: what its page shows in the template's editable containers. */
const pageBlocks = (blocks, model) => {
  const table = itemTable(blocks, model);
  return (blocks || []).filter((b) => b !== table);
};

/**
 * itemFields(parsed, model, { assets, free }) -> { values, json, canonical, valid, warnings }
 * parsed: the item's file as store.page reads it; values: { field: typed value | null }
 * (text, date, datetime, option: strings; number; boolean; tags: a list; image, link and
 * richtext: cells); valid: every required field has a value. free: its template has editable
 * containers, so the file may hold components besides its table (pageBlocks).
 */
function itemFields(parsed, model, { assets = {}, free = false } = {}) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, model: model.name, ...fields });
  const table = itemTable(parsed.blocks, model);
  if (table && table.type !== model.name) warn('item_model_mismatch', { table: table.type });
  if (!table) warn('item_without_table', {});
  if (!free && (parsed.blocks || []).some((b) => b !== table && (b.type !== 'text' || String(b.html || '').replace(/<[^>]+>/g, '').trim()))) warn('item_extra_content', {});

  const byName = new Map(model.fields.map((f) => [slugify(f.name), f]));
  const cells = {};
  let canonical = null;
  // an image written as a link to one of the site's images (as the console writes it) shows that image
  const imageFields = model.fields.map((f) => ({ name: slugify(f.name), kind: f.type === 'image' ? 'image' : 'text' }));
  for (const row of assetImageFields(table?.rows || [], imageFields, assets, 'keyed')) {
    const key = slugify(textOf(row[0]));
    if (!key) continue;
    if (RESERVED.has(key)) canonical = textOf(row[1]).toLowerCase() || null;
    else if (!byName.has(key)) warn('unknown_item_field', { field: key });
    else cells[byName.get(key).name] = row[1];
  }

  const values = {};
  const json = {};
  let valid = Boolean(table);
  for (const field of model.fields) {
    const read = valueOf(field, cells[field.name], assets);
    if (read.error) warn('invalid_item_value', { field: field.name, type: field.type });
    values[field.name] = read.error ? null : read.value;
    json[field.name] = jsonValue(field, values[field.name]);
    if (field.required && isEmpty(values[field.name])) {
      warn('item_missing_required', { field: field.name });
      valid = false;
    }
  }
  return { values, json, canonical, valid, warnings };
}

module.exports = { itemFields, jsonValue, pageBlocks };
