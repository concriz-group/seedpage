'use strict';

/**
 * Template components: new components declared with a field list (in the
 * `components` tab or a theme manifest) and markup from `<name>.liquid`.
 * SeedPage writes the root element, so class naming and theme scopes still hold.
 */

const { slugify } = require('./doc-content');
const { classList } = require('./components/markup');
const { cellValue } = require('./component-templates');
const { rowKey } = require('./components/fields');

const KINDS = new Set(['text', 'richtext', 'image', 'link']);

/** "title, text:richtext" (or a list of such) -> { fields: [{ name, kind }] } or { error } */
function parseFields(list) {
  const parts = (Array.isArray(list) ? list : String(list || '').split(',')).map((p) => String(p).trim());
  const fields = [];
  for (const part of parts) {
    const [rawName, rawKind = 'text', ...rest] = part.split(':').map((x) => x.trim());
    const name = slugify(rawName);
    const kind = rawKind.toLowerCase();
    if (!name || !KINDS.has(kind) || rest.length || fields.some((f) => f.name === name)) return { error: part };
    fields.push({ name, kind });
  }
  return { fields };
}

const isStringList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x);

const given = (list) => (Array.isArray(list) ? list.length > 0 : String(list || '').trim() !== '');

/**
 * templateSpec({ fields, items, variants, description }) -> { spec } or { error: { detail } }
 * `fields` are `field | value` rows; `items` are the cells of every other row.
 */
function templateSpec(spec) {
  const invalid = (detail) => ({ error: { detail } });
  const lists = {};
  for (const key of ['fields', 'items']) {
    if (!given(spec[key]) && (key === 'items' || given(spec.items))) {
      lists[key] = [];
      continue;
    }
    const { fields, error } = parseFields(spec[key]);
    if (error !== undefined) return invalid(`${key} ${error}`);
    lists[key] = fields;
  }
  if (spec.variants !== undefined && !isStringList(spec.variants)) return invalid('variants');
  if (spec.description !== undefined && typeof spec.description !== 'string') return invalid('description');
  return { spec: { ...lists, variants: spec.variants || [], description: (spec.description || '').trim() } };
}


const valuesOf = (fields, cellOf) => Object.fromEntries(fields.map((f, i) => [f.name, cellValue[f.kind](cellOf(f, i))]));
const isEmpty = (row) => row.every((cell) => !cell || cell.kind === 'empty' || (cell.kind === 'richtext' && !cell.text));

/** The block's `field | value` rows as values, and every other row as an item. */
function blockValues(block, spec) {
  const names = new Set(spec.fields.map((f) => f.name));
  const cells = new Map();
  const items = [];
  for (const row of block.rows || []) {
    const key = rowKey(row);
    if (names.has(key)) {
      if (!cells.has(key)) cells.set(key, row[1]);
    } else if (!isEmpty(row)) {
      items.push(valuesOf(spec.items, (f, i) => row[i]));
    }
  }
  return { ...valuesOf(spec.fields, (f) => cells.get(f.name)), items };
}

/** The component's markup, or null when it has no usable template (shown as an unknown block). */
function renderTemplateComponent(block, templates) {
  const spec = templates.component(block.type);
  if (!spec) return null;
  const vars = { ...blockValues(block, spec), component: block.type, variants: block.variants };
  const inner = templates.whole(spec.chain || [block.type], vars);
  return inner === null ? null : `<div class="${[...(spec.chain || [block.type]).slice(0, -1), classList(spec.chain ? spec.chain[spec.chain.length - 1] : block.type, block.variants)].join(' ')}">\n${inner}\n</div>`;
}

const labelOf = (name) => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
const EXAMPLE = {
  text: (label) => label,
  richtext: (label) => label,
  image: (label) => ({ image: label }),
  link: (label) => ({ link: label, href: 'https://example.com/' }),
};

/** The editor catalog entry of a template component (see catalog.js). */
function catalogEntry(name, spec) {
  const labelled = (list) => list.map((f) => ({ ...f, label: labelOf(f.name) }));
  const fields = labelled(spec.fields);
  const items = labelled(spec.items);
  const item = (n) => items.map((f) => EXAMPLE[f.kind](`${f.label} ${n}`));
  return {
    name,
    base: name,
    fixed: [],
    variants: spec.variants,
    defaults: {},
    purpose: spec.description,
    form: 'keyed',
    group: 'site',
    fields,
    items,
    example: [...fields.map((f) => [f.name, EXAMPLE[f.kind](f.label)]), ...(items.length ? [item(1), item(2)] : [])],
  };
}

module.exports = { parseFields, templateSpec, renderTemplateComponent, catalogEntry };
