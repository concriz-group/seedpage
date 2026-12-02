'use strict';

/**
 * Collections (a Sheet or a JSON file in content/data) shown by components:
 * a `cards`, `table` or `products` block with a `source` row is filled with the
 * collection's items, after optional `sort` and `limit` rows. A `products` block
 * may name a `whatsapp` number: each product then gets a link to order it there. A `dishes`
 * block reads each item's section, name, description, price, tags and booking link; a `schedule` block each
 * class's day, time, name, detail, tag and booking link.
 */

const { escapeHtml } = require('./html');
const { slugify } = require('./doc-content');
const { imageCell } = require('./asset-names');
const { labelsOf } = require('./collections');

const OPTIONS = new Set(['source', 'limit', 'sort', 'columns', 'labels', 'filter', 'whatsapp']);
const SOURCE_BLOCKS = new Set(['cards', 'table', 'products', 'dishes', 'schedule']);

const plain = (value) => (value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value).trim());

function collectionOf(labels, records) {
  const columns = labels.map(slugify);
  const items = records
    .map((values) => Object.fromEntries(columns.map((key, i) => [key, plain(values[i])])))
    .filter((item) => Object.values(item).some(Boolean));
  return { labels, columns, items };
}

/** A Sheet tab's rows: the first row names the columns. */
function collectionFromRows(rows = []) {
  const [head = [], ...body] = rows;
  return collectionOf(head.map(plain), body);
}

/** A JSON file: an array of objects, or { items: [...] }; null when it is neither. */
function collectionFromJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null;
  if (!list || !list.every((item) => item && typeof item === 'object' && !Array.isArray(item))) return null;
  const labels = labelsOf(data, list);
  return collectionOf(labels, list.map((item) => labels.map((label) => item[label])));
}

const optionsOf = (block) => {
  const options = {};
  for (const row of block.rows || []) {
    const key = row.length >= 2 ? slugify(row[0]?.text || '') : '';
    if (OPTIONS.has(key)) options[key] = String(row[1]?.text || '').trim();
  }
  return options;
};

const walkBlocks = (tree, fn) => {
  const walk = (blocks) =>
    blocks.map((b) => {
      const inner = b.resolved?.blocks ? { ...b, resolved: { ...b.resolved, blocks: walk(b.resolved.blocks) } } : b;
      return fn(inner);
    });
  return { ...tree, regions: (tree.regions || []).map((r) => ({ ...r, blocks: walk(r.blocks || []) })) };
};

/** The collections a page names. */
function sourcesOf(tree) {
  const names = new Set();
  walkBlocks(tree, (b) => {
    if (SOURCE_BLOCKS.has(b.type)) {
      const { source } = optionsOf(b);
      if (source) names.add(slugify(source));
    }
    return b;
  });
  return [...names];
}

const textCell = (value) => (value ? { kind: 'richtext', text: value, html: `<p>${escapeHtml(value)}</p>` } : { kind: 'empty' });

function cardRow(item, assets, t) {
  const title = item.title || item.name || '';
  const body = item.text || item.description || '';
  const html = [title && `<p><strong>${escapeHtml(title)}</strong></p>`, body && `<p>${escapeHtml(body)}</p>`].filter(Boolean).join('');
  return [
    imageCell(item.image, title, assets),
    html ? { kind: 'richtext', text: [title, body].filter(Boolean).join(' '), html } : { kind: 'empty' },
    item.link ? { kind: 'link', href: item.link, text: item.action || item['link-text'] || t('site.cards.more') } : { kind: 'empty' },
  ];
}

// a payment page or a page of the site: nothing else becomes a link
const safeHref = (value) => (/^(https?:\/\/|\/)/.test(value || '') ? value : '');

/** whatsappHref(number, message) -> a wa.me link that opens a chat with the message written, or '' */
function whatsappHref(number, message) {
  const digits = String(number || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : '';
}

/** A product: [image, name, price, description, buy link, WhatsApp link] */
function productRow(item, assets, t, whatsapp) {
  const name = item.name || item.title || '';
  const buy = safeHref(item.link);
  const chat = whatsappHref(item.whatsapp || whatsapp, t('site.products.message', { name }));
  return [
    imageCell(item.image, name, assets),
    textCell(name),
    textCell(item.price),
    textCell(item.description || item.text),
    buy ? { kind: 'link', href: buy, text: item.action || t('site.products.buy') } : { kind: 'empty' },
    chat ? { kind: 'link', href: chat, text: t('site.products.whatsapp') } : { kind: 'empty' },
  ];
}

/** A dish or a service: [section, name, description, price, tags, link to order or book] */
function dishRow(item, t) {
  const href = safeHref(item.link);
  return [...[item.section, item.name || item.title, item.description || item.text, item.price, item.tags].map(textCell), href ? { kind: 'link', href, text: item.action || t('site.dishes.book') } : { kind: 'empty' }];
}

/** A class: [day, time, name, detail, tag, booking link] */
function scheduleRow(item, t) {
  const href = safeHref(item.link);
  return [...[item.day, item.time, item.name || item.title, item.detail || item.text || item.description, item.tag || item.tags].map(textCell), href ? { kind: 'link', href, text: item.action || t('site.schedule.book') } : { kind: 'empty' }];
}

const comparable = (value) => String(value || '').trim().toLowerCase();

/** `filter | category = Mains` keeps the items whose column has that value. */
function filterItems(items, filter) {
  const at = String(filter || '').indexOf('=');
  if (at < 1) return items;
  const key = slugify(filter.slice(0, at));
  const value = comparable(filter.slice(at + 1));
  return items.filter((item) => comparable(item[key]) === value);
}

function selectItems(items, { sort, limit, filter }) {
  let out = filterItems(items, filter);
  if (sort) {
    const desc = sort.startsWith('-');
    const key = slugify(sort.replace(/^-/, ''));
    out = [...out].sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || ''), undefined, { numeric: true }) * (desc ? -1 : 1));
  }
  const n = Number(limit);
  return Number.isInteger(n) && n > 0 ? out.slice(0, n) : out;
}

// In a table, links and images show as such; other values as text.
function tableCell(key, value, item, assets) {
  if (!value) return { kind: 'empty' };
  const label = item.title || item.name || value;
  if (key === 'image') return imageCell(value, label, assets);
  if (key === 'link' || /^(https?:\/\/|\/)/.test(value)) {
    return { kind: 'richtext', text: label, html: `<p><a href="${escapeHtml(value)}">${escapeHtml(label)}</a></p>` };
  }
  return textCell(value);
}

// labels: the headings to show, in the order of the columns (a translated page writes its own)
function tableRows(collection, items, columnsOption, assets, labelsOption = '') {
  const wanted = columnsOption
    ? columnsOption.split(',').map(slugify).filter((key) => collection.columns.includes(key))
    : collection.columns;
  const headings = labelsOption ? labelsOption.split(',').map((label) => label.trim()) : [];
  const labelOf = (key, i) => headings[i] || collection.labels[collection.columns.indexOf(key)];
  return [wanted.map((key, i) => textCell(labelOf(key, i))), ...items.map((item) => wanted.map((key) => tableCell(key, item[key], item, assets)))];
}

/** applySources(tree, { collections, assets, t }) -> tree with sourced blocks filled and warnings added */
function applySources(tree, { collections, assets, t = (key) => key }) {
  const warnings = [];
  const out = walkBlocks(tree, (block) => {
    if (!SOURCE_BLOCKS.has(block.type)) return block;
    const options = optionsOf(block);
    if (!options.source) return block;
    const name = slugify(options.source);
    const own = block.rows.filter((row) => !(row.length >= 2 && OPTIONS.has(slugify(row[0]?.text || ''))));
    if (!(name in collections)) {
      warnings.push({ code: 'unknown_data_source', source: name });
      return { ...block, rows: own };
    }
    const collection = collections[name];
    if (!collection) {
      warnings.push({ code: 'invalid_data_source', source: name });
      return { ...block, rows: own };
    }
    const items = selectItems(collection.items, options);
    const rowOf = { products: (item) => productRow(item, assets, t, options.whatsapp), dishes: (item) => dishRow(item, t), schedule: (item) => scheduleRow(item, t) }[block.type] || ((item) => cardRow(item, assets, t));
    const rows = block.type === 'table' ? tableRows(collection, items, options.columns, assets, options.labels) : items.map(rowOf);
    return { ...block, rows };
  });
  return { ...out, warnings: [...(tree.warnings || []), ...warnings] };
}

module.exports = { collectionFromRows, collectionFromJson, sourcesOf, applySources, whatsappHref, SOURCE_BLOCKS };
