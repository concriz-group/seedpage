'use strict';

/**
 * A collection (a Sheet of rows, collections.js) turned into a content type (specs/042): a field
 * per column, its type read from the values the column holds, and an item per row. The
 * collection itself is left as it is.
 *
 *   modelFromTable({ labels, rows }, { label, template, parent, assetOf })
 *     -> { model: the type as the console saves it (author-models.js), items: [{ name, values }] }
 */

const { fieldName, isImageColumn, refUrl } = require('../author/model');
const { slugify } = require('./doc-content');

const YES = ['yes', 'true', 'sim'];
const NO = ['no', 'false', 'não', 'nao'];
const NUMBER = /^-?\d+([.,]\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}$/;
const LINK = /^(https?:\/\/|\/)\S*$/;
// the column a row is called by, when no column is named so: the first text one
const TITLES = ['title', 'name', 'titulo', 'nome', 'nombre', 'titre', 'nom'];

/** The type of a column from its label and its values. */
function typeOf(label, values) {
  const filled = values.map((v) => v.trim()).filter(Boolean);
  if (!filled.length) return 'text';
  const all = (test) => filled.every(test);
  if (isImageColumn(label, filled)) return 'image';
  if (all((v) => DATE.test(v))) return 'date';
  if (all((v) => DATE.test(v) || DATETIME.test(v))) return 'datetime';
  if (all((v) => NUMBER.test(v))) return 'number';
  if (all((v) => YES.includes(v.toLowerCase()) || NO.includes(v.toLowerCase()))) return 'boolean';
  if (all((v) => LINK.test(v))) return 'link';
  if (filled.some((v) => v.includes('\n'))) return 'richtext';
  return 'text';
}

/** Field names from the labels: each a valid name, none twice. */
function namesOf(labels) {
  const taken = new Set();
  return labels.map((label, i) => {
    const base = fieldName(label) || `field_${i + 1}`;
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base}_${n}`;
    taken.add(name);
    return name;
  });
}

function valueOf(type, raw, assetOf) {
  const v = String(raw || '').trim();
  if (type === 'richtext') return v ? v.split('\n').map((line) => line.trim()).filter(Boolean).map((text) => ({ text })) : [];
  if (!v) return '';
  if (type === 'boolean') return YES.includes(v.toLowerCase()) ? 'yes' : 'no';
  if (type === 'image') {
    const asset = assetOf(v);
    return asset ? { text: asset.name || v, href: refUrl(asset.fileId) } : { text: v, href: v };
  }
  if (type === 'link') return { text: v, href: v };
  return v;
}

const DESCRIPTIONS = ['description', 'descricao', 'descripcion', 'summary', 'resumo', 'resumen'];
const filled = (row) => row.some((v) => String(v || '').trim());

/** A table's row as the first table's columns: by the same label, else at the same place. */
function aligned(table, labels) {
  const own = table.labels.map((l) => String(l).trim().toLowerCase());
  const at = labels.map((l, i) => {
    const same = own.indexOf(String(l).trim().toLowerCase());
    return same >= 0 ? same : i;
  });
  return table.rows.filter(filled).map((row) => at.map((k) => row[k] || ''));
}

/**
 * A field's label in each language that has one of its own: that language's heading where it
 * differs from the main one, else labelFor(language, name), a known translation of the name.
 */
function labelsIn([main, ...tables], i, name, labelFor) {
  const labels = {};
  const key = (l) => String(l || '').trim().toLowerCase();
  const heads = main.labels.map(key);
  for (const table of [main, ...tables]) {
    if (!table.language) continue;
    // the column at the same place, when the table has no column of the main heading (aligned)
    const same = table.labels.map(key).includes(heads[i]);
    const own = same || heads.includes(key(table.labels[i])) ? '' : String(table.labels[i] || '').trim();
    const label = own || labelFor(table.language, name);
    if (label && label !== main.labels[i]) labels[table.language.toLowerCase()] = label;
  }
  return labels;
}

/**
 * modelFromTables([{ language, labels, rows }], options) -> { model, items: [{ name, language, values }] }
 * The first table is the main language's: its columns are the fields and its rows the items;
 * the row at the same place in another language's table is that item there (its translation,
 * the same name), as AEM and WEM keep one item per language at the same path.
 */
function modelFromTables(tables, { label = '', template = '', parent = '', assetOf = () => null, labelFor = () => null } = {}) {
  const [main, ...others] = tables;
  const labels = main.labels;
  const rowsOf = [main, ...others].map((table) => aligned(table, labels));
  const rows = rowsOf[0];
  const names = namesOf(labels);
  const types = labels.map((l, i) => typeOf(l, rowsOf.flat().map((r) => r[i] || '')));
  const titled = names.findIndex((n) => TITLES.includes(n));
  const title = titled >= 0 ? titled : Math.max(0, types.indexOf('text'));
  // the title is required when every row has one, so no row is left out
  const named = rowsOf.flat().every((row) => String(row[title] || '').trim());
  const fields = labels.map((l, i) => ({ name: names[i], type: types[i], label: l, labels: labelsIn(tables, i, names[i], labelFor), required: i === title && named, options: [] }));
  const roles = { title: names[title] };
  const described = names.findIndex((n, i) => DESCRIPTIONS.includes(n) && i !== title);
  if (described >= 0) roles.description = names[described];
  const image = types.indexOf('image');
  if (image >= 0) roles.image = names[image];
  const date = types.findIndex((t) => t === 'date' || t === 'datetime');
  if (date >= 0) roles.date = names[date];
  const model = { label, labels: {}, template, roles, fields, channels: parent ? [{ site: '', parent, canonical: true }] : [] };
  const unique = (taken, base) => {
    let name = base;
    for (let n = 2; taken.has(name); n += 1) name = `${base}-${n}`;
    taken.add(name);
    return name;
  };
  const mainNames = [];
  const taken = new Set();
  const items = rows.map((row, r) => {
    const name = unique(taken, slugify(row[title] || '') || `item-${r + 1}`);
    mainNames.push(name);
    return { name, language: main.language || null, values: Object.fromEntries(names.map((n, i) => [n, valueOf(types[i], row[i], assetOf)])) };
  });
  others.forEach((table, t) => {
    const mine = new Set();
    rowsOf[t + 1].forEach((row, r) => {
      // its translation where the main language has the row; a row more is an item of its own
      const name = r < mainNames.length ? mainNames[r] : unique(new Set([...taken, ...mine]), slugify(row[title] || '') || `item-${r + 1}`);
      mine.add(name);
      items.push({ name, language: table.language || null, values: Object.fromEntries(names.map((n, i) => [n, valueOf(types[i], row[i], assetOf)])) });
    });
  });
  return { model, items };
}

/** modelFromTable(table, options): one table, a site in one language */
const modelFromTable = (table, options) => modelFromTables([{ language: null, ...table }], options);

module.exports = { modelFromTable, modelFromTables, typeOf };
