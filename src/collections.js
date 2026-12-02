'use strict';

/**
 * A site's collection (content/data: a menu, products, classes) as a table the console edits,
 * and back into its own file: a Sheet's first tab (its first row the column names) or a JSON
 * file (a list of objects, or { items: [...] }, with `columns` naming them before there are rows).
 * The build reads them (data-sources.js).
 *
 *   tableOf({ kind, tabs, text }) -> { labels, rows }: every value a string
 *   fileOf({ kind, tabs, text }, { labels, rows }) -> { tabs } (sheet) or { text } (json)
 *   checkTable(table) -> the table, or an error with code `invalid_collection`
 */

const INVALID = 'invalid_collection';
const MAX_ROWS = 5000;

const plain = (value) => (value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value));
const invalid = (why) => Object.assign(new Error(`invalid collection: ${why}`), { code: INVALID });

function listOf(text) {
  let data;
  try {
    data = JSON.parse(String(text || '[]'));
  } catch {
    return { list: [], wrapper: null };
  }
  if (Array.isArray(data)) return { list: data, wrapper: null };
  if (data && Array.isArray(data.items)) return { list: data.items, wrapper: data };
  return { list: [], wrapper: null };
}

/** The columns a JSON file names (a new collection, still without rows), then those its items have. */
function labelsOf(wrapper, items) {
  const named = Array.isArray(wrapper?.columns) ? wrapper.columns.filter((c) => typeof c === 'string') : [];
  return [...new Set([...named, ...items.flatMap((item) => Object.keys(item))])];
}

function tableOf({ kind, tabs = {}, text = '' }) {
  if (kind === 'sheet') {
    const [head = [], ...body] = Object.values(tabs)[0] || [];
    const labels = head.map(plain);
    return { labels, rows: body.map((row) => labels.map((_, i) => plain(row[i]))) };
  }
  const { list, wrapper } = listOf(text);
  const items = list.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
  const labels = labelsOf(wrapper, items);
  return { labels, rows: items.map((item) => labels.map((label) => plain(item[label]))) };
}

function checkTable(table) {
  const labels = table?.labels;
  const rows = table?.rows;
  if (!Array.isArray(labels) || !labels.length || !labels.every((l) => typeof l === 'string' && l.trim())) throw invalid('column names');
  if (new Set(labels.map((l) => l.trim().toLowerCase())).size !== labels.length) throw invalid('repeated column');
  if (!Array.isArray(rows) || rows.length > MAX_ROWS || !rows.every((row) => Array.isArray(row) && row.length <= labels.length && row.every((v) => typeof v === 'string'))) throw invalid('rows');
  return { labels: labels.map((l) => l.trim()), rows };
}

/** A value back in the type its column had: numbers and true/false stay so. */
function typer(list, label) {
  const values = list.map((item) => item?.[label]).filter((v) => v !== undefined && v !== '');
  if (values.length && values.every((v) => typeof v === 'number')) return (v) => (v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v);
  if (values.length && values.every((v) => typeof v === 'boolean')) return (v) => (v === 'true' ? true : v === 'false' ? false : v);
  return (v) => v;
}

function fileOf({ kind, tabs = {}, text = '' }, table) {
  const { labels, rows } = checkTable(table);
  const full = rows.map((row) => labels.map((_, i) => row[i] ?? ''));
  if (kind === 'sheet') {
    const name = Object.keys(tabs)[0] || 'items';
    return { tabs: { [name]: [labels, ...full] } };
  }
  const { list, wrapper } = listOf(text);
  const types = labels.map((label) => typer(list, label));
  const items = full.map((row) => Object.fromEntries(labels.map((label, i) => [label, types[i](row[i])])));
  const kept = wrapper && Array.isArray(wrapper.columns) ? { ...wrapper, columns: labels } : wrapper;
  return { text: `${JSON.stringify(kept ? { ...kept, items } : items, null, 2)}\n` };
}

module.exports = { labelsOf, tableOf, fileOf, checkTable, INVALID };
