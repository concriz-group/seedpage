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
// inside a line: [text](address), ***bold italic***, **bold**, *italic* (never around spaces: 5 * 3 stays)
const INLINE = /\[([^\]]*)\]\((\S+?)\)|\*\*\*(\S(?:.*?\S)?)\*\*\*|\*\*(\S(?:.*?\S)?)\*\*|\*(\S(?:.*?\S)?)\*/g;

/** The styled parts of a line's text: [{ text, bold?, italic?, href? }] */
function inlineRuns(text, style = {}) {
  const runs = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index), ...style });
    if (m[1] !== undefined) runs.push(...inlineRuns(m[1], { ...style, href: m[2] }));
    else if (m[3] !== undefined) runs.push(...inlineRuns(m[3], { ...style, bold: true, italic: true }));
    else if (m[4] !== undefined) runs.push(...inlineRuns(m[4], { ...style, bold: true }));
    else runs.push(...inlineRuns(m[5], { ...style, italic: true }));
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at), ...style });
  return runs;
}

/** textToParagraphs(text) -> the paragraphs a text cell is written with: a line each, blank lines dropped. */
function textToParagraphs(text) {
  return String(text)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const heading = line.match(HEADING);
      const bullet = !heading && line.match(BULLET);
      const own = heading ? { style: `HEADING_${heading[1].length}` } : bullet ? { bullet: true } : {};
      return model.compactParagraph({ ...own, runs: inlineRuns(heading ? heading[2] : bullet ? bullet[1] : line) });
    });
}

/** A paragraph's parts as an agent reads them: marks around styled words, a link around its words. */
function inlineText(p) {
  const runs = p.runs || [{ text: p.text, bold: p.bold, href: p.href }];
  const marked = (r) => {
    const mark = r.bold && r.italic ? '***' : r.bold ? '**' : r.italic ? '*' : '';
    return `${mark}${r.text}${mark}`;
  };
  let out = '';
  for (let i = 0; i < runs.length; ) {
    const href = runs[i].href;
    let j = i;
    let words = '';
    while (j < runs.length && runs[j].href === href) words += marked(runs[j++]);
    out += href ? `[${words}](${href})` : words;
    i = j;
  }
  return out;
}

/** paragraphsToText(paragraphs) -> the same text as an agent writes it */
function paragraphsToText(paragraphs) {
  return paragraphs
    .map((p) => {
      if (p.style && /^HEADING_\d$/.test(p.style)) return `${'#'.repeat(Number(p.style.slice(8)))} ${inlineText(p)}`;
      if (p.bullet) return `- ${inlineText(p)}`;
      return inlineText(p);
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
