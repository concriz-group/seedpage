'use strict';

/**
 * A component as an AI agent reads and writes it: its fields by name, its repeated items as
 * objects and its options, instead of the Doc table's rows. The conversion is the editor's
 * own (author/model.js contentOf, rowsOf); this module only turns its values into what an
 * agent writes well (a text as lines with a little Markdown) and back.
 */

const model = require('../author/model');

const refused = (code, field) => Object.assign(new Error(`${code}: ${field}`), { code, field });

const HEADING = /^(#{1,6}) (.*)$/;
const BULLET = /^- (.*)$/;
const BOLD = /^\*\*(.*)\*\*$/;
const LINK = /^\[(.*)\]\((\S+)\)$/;

/** textToParagraphs(text) -> the paragraphs a text cell is written with: a line each, blank lines dropped. */
function textToParagraphs(text) {
  return String(text)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const heading = line.match(HEADING);
      if (heading) return { text: heading[2], style: `HEADING_${heading[1].length}` };
      const bullet = line.match(BULLET);
      if (bullet) return { text: bullet[1], bullet: true };
      const bold = line.match(BOLD);
      if (bold) return { text: bold[1], bold: true };
      const link = line.match(LINK);
      if (link) return { text: link[1], href: link[2] };
      return { text: line };
    });
}

/** paragraphsToText(paragraphs) -> the same text as an agent writes it */
function paragraphsToText(paragraphs) {
  return paragraphs
    .map((p) => {
      if (p.style && /^HEADING_\d$/.test(p.style)) return `${'#'.repeat(Number(p.style.slice(8)))} ${p.text}`;
      if (p.bullet) return `- ${p.text}`;
      if (p.href) return `[${p.text}](${p.href})`;
      if (p.bold) return `**${p.text}**`;
      return p.text;
    })
    .join('\n');
}

// a list (a menu's items) is a list of links, or of words where an item links nowhere
const forAgent = (value, field) => {
  if (value.kind === 'link') return { text: value.text, href: value.href };
  if (value.kind === 'image') return { image: value.src, alt: value.alt };
  if (field && field.kind === 'list') return value.paragraphs.map((p) => (p.href ? { text: p.text, href: p.href } : p.text));
  return paragraphsToText(value.paragraphs);
};
const shown = (values, fields = []) => Object.fromEntries(Object.entries(values).filter(([, v]) => !model.isEmpty(v)).map(([k, v]) => [k, forAgent(v, fields.find((f) => f.name === k))]));

/** componentForAgent(block, entry) -> { id, type, variants, fields?, items?, options? } (text between components: { id, type, text }) */
function componentForAgent(block, entry) {
  if (block.type === 'text' && block.html !== undefined) return { id: block.id, type: 'text', text: paragraphsToText(model.cellToValue({ kind: 'richtext', html: block.html }).paragraphs) };
  const out = { id: block.id, type: block.type, variants: block.variants || [] };
  if (!entry) return out;
  const content = model.contentOf(block, entry);
  const names = model.itemFields(entry).map((f) => f.name);
  const fields = shown(content.values, model.contentFields(entry));
  const items = content.items.map((item) => shown(Object.fromEntries(item.map((v, i) => [names[i], v]))));
  if (Object.keys(fields).length) out.fields = fields;
  if (items.length) out.items = items;
  if (Object.keys(content.options).length) out.options = content.options;
  return out;
}

// what the agent sent for a field, as the editor's value
function valueOf(sent, field, assetOf) {
  if (Array.isArray(sent) && field.kind === 'list') {
    return { kind: 'text', paragraphs: sent.map((x) => (typeof x === 'string' ? { text: x, bullet: true } : { text: String(x.text || x.href || ''), ...(x.href ? { href: x.href } : {}), bullet: true })) };
  }
  if (typeof sent === 'string') return field.kind === 'link' ? { kind: 'link', text: sent, href: sent } : { kind: 'text', paragraphs: textToParagraphs(sent) };
  if (sent && typeof sent === 'object' && typeof sent.asset === 'string') {
    const asset = assetOf(sent.asset);
    if (!asset) throw refused('unknown_asset', field.name);
    return model.assetValue(asset);
  }
  if (sent && typeof sent === 'object' && typeof sent.href === 'string') return { kind: 'link', text: String(sent.text || sent.href), href: sent.href };
  throw refused('invalid_value', field.name);
}

/**
 * rowsFromAgent({ fields, items, options }, entry, block, { assetOf }) -> the rows to write: the component's
 * content (block, or empty for a new one) with what the agent sent put over it
 */
function rowsFromAgent(sent, entry, block, { assetOf = () => null } = {}) {
  const content = block ? model.contentOf(block, entry) : { values: {}, items: [], options: {}, order: [], extra: [] };
  const byName = new Map(model.contentFields(entry).map((f) => [f.name, f]));
  const optionNames = model.optionsOf(entry).map((f) => f.name);
  const itemFields = model.itemFields(entry);
  for (const [name, value] of Object.entries(sent.fields || {})) {
    if (!byName.has(name)) throw refused('unknown_field', name);
    content.values[name] = valueOf(value, byName.get(name), assetOf);
  }
  if (sent.items) {
    content.items = sent.items.map((item) => {
      for (const name of Object.keys(item)) if (!itemFields.some((f) => f.name === name)) throw refused('unknown_field', name);
      return itemFields.map((f) => (item[f.name] === undefined ? undefined : valueOf(item[f.name], f, assetOf)));
    });
  }
  for (const [name, value] of Object.entries(sent.options || {})) {
    if (!optionNames.includes(name)) throw refused('unknown_field', name);
    content.options[name] = String(value);
  }
  return model.rowsOf(content, entry);
}

module.exports = { componentForAgent, rowsFromAgent, textToParagraphs, paragraphsToText };
