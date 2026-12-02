'use strict';

/**
 * Content items as an AI agent reads and writes them (specs/038-agent-items): values by field
 * name, rich text as lines with a little Markdown (mcp-components.js), a picture of the site
 * as { asset: <path> }. The other way, an agent's values become what the console sends, so
 * the console's own checks (author-items.js) apply.
 */

const model = require('../author/model');
const { textToParagraphs, paragraphsToText } = require('./mcp-components');

const refused = (code, field) => Object.assign(new Error(`${code}: ${field}`), { code, field });
const TEXTUAL = new Set(require('../author/model').TEXT_TYPES);

// a value as the agent sees it, or undefined when the field is empty
function forAgent(field, value, assets) {
  if (field.type === 'richtext') return Array.isArray(value) && value.length ? paragraphsToText(value) : undefined;
  if (field.type === 'image' && value?.image) return { image: value.image, alt: value.alt || '' };
  if (field.type === 'image' || field.type === 'link') {
    if (!value?.href) return undefined;
    const id = model.assetIdOf({ kind: 'link', href: value.href });
    const asset = id && assets.find((a) => a.fileId === id);
    return asset ? { asset: asset.path } : { text: value.text, href: value.href };
  }
  return value === '' || value === null || value === undefined ? undefined : value;
}

/**
 * itemForAgent(info, entry, { language, title, assets }) -> { id, model, folder, slug, language,
 * title, address, values }; info: the console's item (author-items.js itemInfo), entry: its
 * model as the site lists it
 */
function itemForAgent(info, entry, { language = null, title = '', assets = [] } = {}) {
  const values = {};
  for (const field of entry.fields) {
    const value = forAgent(field, info.values[field.name], assets);
    if (value !== undefined) values[field.name] = value;
  }
  return { id: info.id, model: info.model, folder: info.folder, slug: info.slug, language, title, address: info.address, values };
}

const textual = (field, sent) => {
  if (field.type === 'tags' && Array.isArray(sent)) return sent.map(String);
  if (field.type === 'boolean' && typeof sent === 'boolean') return sent ? 'yes' : 'no';
  if (typeof sent === 'number') return String(sent);
  if (typeof sent === 'string') return sent;
  throw refused('invalid_value', field.name);
};

const linked = (field, sent, assetOf) => {
  if (sent && typeof sent === 'object' && typeof sent.asset === 'string') {
    const asset = assetOf(sent.asset);
    if (!asset) throw refused('unknown_asset', field.name);
    const value = model.assetValue(asset);
    return { text: value.text, href: value.href };
  }
  // the Doc's own picture, sent back as it was read: it stays in its cell
  if (field.type === 'image' && sent && typeof sent === 'object' && typeof sent.image === 'string') return null;
  if (sent && typeof sent === 'object' && typeof sent.href === 'string') return { text: String(sent.text || sent.href), href: sent.href };
  if (typeof sent === 'string') {
    const asset = field.type === 'image' && assetOf(sent);
    return asset ? linked(field, { asset: sent }, assetOf) : { text: sent, href: sent };
  }
  throw refused('invalid_value', field.name);
};

/**
 * itemValuesFromAgent(values, entry, { assetOf }) -> the values the console sends for them;
 * assetOf(path) -> the site's image asset at that path, or null
 */
function itemValuesFromAgent(values, entry, { assetOf = () => null } = {}) {
  const byName = new Map(entry.fields.map((f) => [f.name, f]));
  const out = {};
  for (const [name, sent] of Object.entries(values || {})) {
    const field = byName.get(name);
    if (!field) throw refused('unknown_field', name);
    if (sent === null || sent === undefined) out[name] = field.type === 'richtext' ? [] : '';
    else if (TEXTUAL.has(field.type)) out[name] = textual(field, sent);
    else if (field.type === 'richtext') {
      if (typeof sent !== 'string') throw refused('invalid_value', name);
      out[name] = textToParagraphs(sent);
    } else out[name] = linked(field, sent, assetOf);
  }
  return out;
}

module.exports = { itemForAgent, itemValuesFromAgent };
