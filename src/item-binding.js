'use strict';

/**
 * The item fields a model's detail template shows (specs/037-content-types): a locked
 * component of the template names them once in its `fields` column, and every detail page
 * fills that component with its own item's values.
 *
 *   image=cover; text=title,description     a component field from one or more item fields
 *   items=start,venue,price                 a list component (facts): a `label | value` row each
 *   text=description                        on running text (`text`), its content
 *   link=venue                              another item (an `item` field): a link to its page, its title
 *
 * Any component with an editor (its `fields` and `form`) can take item fields; no component
 * knows about items.
 */

const { escapeHtml } = require('./html');
const { labelIn } = require('./model-sheet');
const { mapNodes } = require('./nodes');

const TEXT_KINDS = new Set(['text', 'richtext']);

/** "image=cover; text=title,description" -> [{ target: 'image', sources: ['cover'] }, ...] */
function parseBinding(written) {
  return String(written || '')
    .split(';')
    .map((part) => part.split('='))
    .filter(([target, sources]) => target && target.trim() && sources !== undefined)
    .map(([target, sources]) => ({ target: target.trim().toLowerCase(), sources: sources.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) }));
}

const isEmpty = (value) => value === null || value === undefined || (Array.isArray(value) && !value.length);
const richtext = (html, text) => ({ kind: 'richtext', html, text });

/** A value as words of the page's language: dates and numbers in its locale. */
function wordsOf(field, value, { locale, t }) {
  const utc = (iso) => new Date(`${iso}${iso.length === 10 ? 'T00:00' : ''}:00Z`);
  if (field.type === 'date') return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(utc(value));
  if (field.type === 'datetime') return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(utc(value));
  if (field.type === 'number') return new Intl.NumberFormat(locale).format(value);
  if (field.type === 'boolean') return t(value ? 'site.item.yes' : 'site.item.no');
  if (field.type === 'tags') return value.join(', ');
  return String(value);
}

/** A value as HTML: its own for rich text, a link, a paragraph of words. */
function htmlOf(field, value, ctx) {
  if (field.type === 'richtext') return value.html;
  if (field.type === 'item' && !value.href) return `<p>${escapeHtml(value.text)}</p>`;
  if (field.type === 'link' || field.type === 'item') return `<p><a href="${escapeHtml(value.href)}">${escapeHtml(value.text || value.href)}</a></p>`;
  return `<p>${escapeHtml(wordsOf(field, value, ctx))}</p>`;
}

const FILE_NAME = /^[^\s/]+\.(jpe?g|png|gif|webp|avif|svg)$/i;

/** The cell a component field gets from its item fields, or { error }. */
function cellFor(target, sources, ctx) {
  const shown = sources.filter((f) => !isEmpty(ctx.values[f.name]));
  if (target.kind === 'image' || target.kind === 'link') {
    const kind = sources[0]?.type === 'item' ? 'link' : sources[0]?.type;
    if (sources.length !== 1 || kind !== target.kind) return { error: true };
    const value = shown.length ? ctx.values[shown[0].name] : null;
    // another item without a page here is no link
    // a photo without its own description (a file name is none) is described by the item's title
    const title = ctx.fields?.get(ctx.titleField);
    if (value?.kind === 'image' && (!value.alt || FILE_NAME.test(value.alt)) && title && !isEmpty(ctx.values[title.name])) return { cell: { ...value, alt: wordsOf(title, ctx.values[title.name], ctx) } };
    return { cell: value && (value.kind !== 'link' || value.href) ? value : { kind: 'empty' } };
  }
  if (!TEXT_KINDS.has(target.kind) || sources.some((f) => f.type === 'image')) return { error: true };
  if (!shown.length) return { cell: { kind: 'empty' } };
  // a text field takes words; rich text takes the title as the field's heading, the rest as they are
  if (target.kind === 'text') return { cell: richtext(`<p>${escapeHtml(shown.map((f) => plain(f, ctx)).join(' '))}</p>`, shown.map((f) => plain(f, ctx)).join(' ')) };
  const html = shown
    .map((f) => {
      if (f.name !== ctx.titleField) return htmlOf(f, ctx.values[f.name], ctx);
      const words = escapeHtml(wordsOf(f, ctx.values[f.name], ctx));
      // a field's title is a heading of its level (a hero's h1), else a bold line, as the editor writes it
      return Number.isInteger(target.title) ? `<h${target.title}>${words}</h${target.title}>` : `<p><strong>${words}</strong></p>`;
    })
    .join('');
  return { cell: richtext(html, shown.map((f) => plain(f, ctx)).join(' ')) };
}

function plain(field, ctx) {
  const value = ctx.values[field.name];
  if (field.type === 'richtext') return value.text || '';
  if (field.type === 'link' || field.type === 'item') return value.text || value.href;
  return wordsOf(field, value, ctx);
}

/** A component's rows from its fields' cells, by its form (the way its Doc table is written). */
function rowsOf(editor, cells, items) {
  const fields = (editor.fields || []).filter((f) => f.kind !== 'option');
  const empty = { kind: 'empty' };
  const has = (f) => cells[f.name] && cells[f.name].kind !== 'empty';
  if (items) return items;
  if (editor.form === 'keyed') return fields.filter(has).map((f) => [richtext('', f.name), cells[f.name]]);
  if (editor.form === 'cells') return [fields.filter(has).map((f) => cells[f.name])];
  return [fields.map((f) => cells[f.name] || empty)];
}

/**
 * bindItem(nodes, { model, values, language, locale, t, editorOf }) -> { nodes, warnings }
 * nodes: a composed page (compose.js); values: the item's (item-fields.js);
 * editorOf(type): a component's editor ({ fields, form }), or null.
 */
function bindItem(nodes, { model, values, language = '', locale = 'en', t = (key) => key, editorOf = () => null }) {
  const warnings = [];
  const byName = new Map(model.fields.map((f) => [f.name, f]));
  const ctx = { values, locale, t, titleField: model.roles.title, fields: byName };
  const fill = (node) => {
    if (!node.bind) return node;
    const bindings = parseBinding(node.bind);
    const wrong = (target) => warnings.push({ code: 'invalid_binding', component: node.id, field: target });
    if (node.type === 'text') {
      const text = bindings.find((b) => b.target === 'text');
      const sources = (text?.sources || []).map((s) => byName.get(s));
      if (!text || !sources.length || sources.some((f) => !f || f.type === 'image')) {
        wrong(text ? text.target : bindings[0]?.target || '');
        return node;
      }
      return { ...node, html: sources.filter((f) => !isEmpty(values[f.name])).map((f) => htmlOf(f, values[f.name], ctx)).join('') };
    }
    const editor = editorOf(node.type);
    if (!editor) {
      wrong('');
      return node;
    }
    const cells = {};
    let items = null;
    for (const { target, sources: names } of bindings) {
      const sources = names.map((s) => byName.get(s));
      if (!sources.length || sources.some((f) => !f)) {
        wrong(target);
        continue;
      }
      if (target === 'items') {
        if (sources.some((f) => f.type === 'image')) {
          wrong(target);
          continue;
        }
        items = sources.filter((f) => !isEmpty(values[f.name])).map((f) => [richtext('', labelIn(f, language)), richtext(htmlOf(f, values[f.name], ctx), plain(f, ctx))]);
        continue;
      }
      const field = (editor.fields || []).find((f) => f.name === target && f.kind !== 'option');
      const made = field ? cellFor(field, sources, ctx) : { error: true };
      if (made.error) wrong(target);
      else cells[target] = made.cell;
    }
    return { ...node, rows: rowsOf(editor, cells, items) };
  };
  return { nodes: mapNodes(nodes, fill), warnings };
}

/**
 * itemReferences(model, values, find) -> { values, deps, warnings }: each `item` field's name of
 * another item becomes { kind: 'link', text: its title, href: its page here or null };
 * find(model, slug) -> { fileId, text, href } or null (not there, or incomplete)
 */
async function itemReferences(model, values, find) {
  const out = { ...values };
  const deps = [];
  const warnings = [];
  for (const field of model.fields.filter((f) => f.type === 'item' && !isEmpty(values[f.name]))) {
    const target = (field.options[0] || '').toLowerCase();
    const found = await find(target, values[field.name]);
    if (found) deps.push(found.fileId);
    else warnings.push({ code: 'item_reference_not_found', field: field.name, target: `${target}/${values[field.name]}` });
    out[field.name] = found ? { kind: 'link', text: found.text, href: found.href } : null;
  }
  return { values: out, deps, warnings };
}

// a picture's place: a light box with the field's name
const placeholderImage = (label) => ({
  kind: 'image',
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600"><rect width="1200" height="600" fill="#e4e7ec"/><text x="600" y="310" font-family="sans-serif" font-size="40" fill="#6b7280" text-anchor="middle">${escapeHtml(label)}</text></svg>`)}`,
  alt: label,
});

/**
 * sampleItem(model, language) -> { model, values }: an item whose every value is its field's name,
 * [Price], so a type's template shows in its editor where each field goes
 */
function sampleItem(model, language = '') {
  const named = (f) => `[${labelIn(f, language)}]`;
  const fields = model.fields.map((f) => (f.type === 'image' ? f : { ...f, type: f.type === 'richtext' ? 'richtext' : 'text' }));
  const values = Object.fromEntries(fields.map((f) => [f.name, f.type === 'image' ? placeholderImage(named(f)) : f.type === 'richtext' ? richtext(`<p>${escapeHtml(named(f))}</p>`, named(f)) : named(f)]));
  return { model: { ...model, fields }, values };
}

module.exports = { sampleItem, bindItem, parseBinding, itemReferences };
