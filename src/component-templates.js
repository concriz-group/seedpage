'use strict';

/**
 * Component templates: every component is a folder of Liquid files
 * (`teaser/teaser.liquid` for the whole markup, `teaser/title.liquid` for one
 * part). Folders come in layers, lowest first: SeedPage core, the theme chain,
 * then the site's `conf/components/` in Drive. A higher layer overrides a file
 * of a lower one, as an overlay does in AEM, and a derived component looks up
 * its own folder before its base's (`extends`, like `sling:resourceSuperType`).
 * `{{ core }}` renders the file it overrides.
 *
 * Templates outside the core are untrusted: values are always escaped, scripts
 * and event handlers are refused, and a bad template gives way to the one below.
 */

const crypto = require('crypto');
const { Liquid } = require('liquidjs');
const { escapeHtml } = require('./html');
const { slugify } = require('./doc-content');
const { image, button } = require('./components/atoms');

/** Markup SeedPage made safe itself (core parts, rich text, images, buttons). */
class SafeHtml {
  constructor(html) {
    this.html = String(html || '');
  }

  toString() {
    return this.html;
  }
}

const safe = (html) => new SafeHtml(html);

/** Template values of a cell by field kind: an image is { src, alt, html }, a link { href, text, html }. */
const cellValue = {
  text: (cell) => cell?.text || '',
  richtext: (cell) => safe(cell?.html || ''),
  image: (cell) => (cell?.kind === 'image' ? { src: cell.src, alt: cell.alt || '', html: safe(image(cell)) } : null),
  link: (cell) => (cell?.kind === 'link' ? { href: cell.href, text: cell.text, html: safe(button(cell)) } : null),
};

/** Names a block's files are looked up under: its own, each component it extends, then the core one. */
const namesOf = (block, base) => [...(block.chain || (block.derived ? [block.derived] : [])), base];

const FOLDER_FILE = /^([^/.]+)\/([^/.]+)\.liquid$/i;
const FLAT_FILE = /^([^/.]+)(?:\.([^/.]+))?\.liquid$/i;

/**
 * The key of a template file by its path in a components folder:
 * "teaser/title.liquid" -> { key: "teaser/title" }. The flat names of features
 * 015 and 016 ("teaser.title.liquid", "price-box.liquid") still work and are
 * marked `legacy`. null when the path is not a template.
 */
function templateKey(path) {
  const folder = String(path).match(FOLDER_FILE);
  if (folder) {
    const [component, file] = [slugify(folder[1]), slugify(folder[2])];
    return component && file ? { key: `${component}/${file}` } : null;
  }
  const flat = String(path).match(FLAT_FILE);
  if (!flat) return null;
  const component = slugify(flat[1]);
  const file = flat[2] === undefined ? component : slugify(flat[2]);
  return component && file ? { key: `${component}/${file}`, legacy: true } : null;
}

// `echo` writes without the output escaping that `{{ }}` gets.
const UNSAFE_SOURCE = [/<\s*(script|iframe|object|embed)\b/i, /\bsrcdoc\b/i, /[\s"'/]on[a-z]+\s*=/i, /javascript\s*:/i, /\{%-?\s*(echo|liquid)\b/];
const URL_ATTR = /\b(?:href|src)\s*=\s*["']?\s*([a-z][a-z0-9+.-]*):/gi;
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

/** The reason a template source is refused, or null. */
function unsafeReason(source) {
  const hit = UNSAFE_SOURCE.map((re) => source.match(re)).find(Boolean);
  return hit ? hit[0].trim() : null;
}

const unsafeUrl = (html) => [...html.matchAll(URL_ATTR)].map((m) => m[1]).find((scheme) => !SAFE_SCHEMES.has(scheme.toLowerCase())) || null;

function engine() {
  const liquid = new Liquid({
    templates: {},
    outputEscape: (value) => (value instanceof SafeHtml ? value.html : escapeHtml(value)),
    parseLimit: 100_000,
    renderLimit: 1_000,
    memoryLimit: 10_000_000,
  });
  liquid.registerFilter('raw', (value) => value);
  // the theme's texts in the page's language (themeTexts): {{ 'featured-trip' | t }}
  liquid.registerFilter('t', function t(key) {
    const texts = this.context.getSync(['texts']) || {};
    return texts[key] ?? key;
  });
  return liquid;
}

/**
 * createTemplates([{ key, source, origin, core? }], specs) -> { part, parts, whole, component, warnings }
 * Sources come lowest layer first. origin ({ fileId } or { file }) goes into
 * warnings so they link to the file to fix. Core sources are trusted: a broken
 * one is a programming error. specs: template components by name.
 */
function createTemplates(sources, specs = {}) {
  const liquid = engine();
  const layers = new Map();
  const warned = new Set();
  const warnings = [];
  const warn = (entry, code, detail) => {
    const id = `${entry.key}\0${JSON.stringify(entry.origin)}`;
    if (warned.has(id)) return;
    warned.add(id);
    warnings.push({ code, template: entry.key, ...entry.origin, detail });
  };

  for (const { key, source: saved, origin = {}, core = false } of sources) {
    // a file saved on Windows (or checked out there) renders as one saved anywhere else
    const source = saved.replace(/\r\n?/g, '\n');
    const entry = { key, origin, core, usesCore: /\bcore\b/.test(source) };
    const reason = core ? null : unsafeReason(source);
    if (reason) {
      warn(entry, 'unsafe_component_template', reason);
      continue;
    }
    try {
      entry.tpl = liquid.parse(source);
    } catch (err) {
      if (core) throw new Error(`core template ${key}: ${err.message}`);
      warn(entry, 'invalid_component_template', err.message);
      continue;
    }
    if (!layers.has(key)) layers.set(key, []);
    layers.get(key).push(entry);
  }

  for (const [name, spec] of Object.entries(specs)) {
    const root = spec.chain ? spec.chain[spec.chain.length - 1] : name;
    if (root === name && !layers.has(`${name}/${name}`)) warn({ key: name, origin: {} }, 'missing_component_template', `${name}/${name}.liquid`);
  }

  // highest layer first, the derived component's files before its base's; the
  // whole markup (the base's own name) is <name>/<name>.liquid at every level
  const chainOf = (names, file) => {
    const main = file === names[names.length - 1];
    return names.flatMap((name) => [...(layers.get(`${name}/${main ? name : file}`) || [])].reverse());
  };

  /** Renders chain[i], giving it the rest of the chain as `core`; null when nothing is left. */
  function renderChain(chain, i, vars) {
    const entry = chain[i];
    if (!entry) return null;
    const below = () => renderChain(chain, i + 1, vars);
    try {
      const html = liquid.renderSync(entry.tpl, entry.usesCore ? { ...vars, core: safe(below() || '') } : vars);
      const scheme = entry.core ? null : unsafeUrl(html);
      if (!scheme) return html;
      warn(entry, 'unsafe_component_template', `${scheme}:`);
    } catch (err) {
      if (entry.core) throw new Error(`core template ${entry.key}: ${err.message}`);
      warn(entry, 'invalid_component_template', err.message);
    }
    return below();
  }

  /** The markup of one file of a component (`title`, or the component's own name for all of it). */
  const part = (names, file, vars) => renderChain(chainOf(names, file), 0, vars) || '';

  /** The templates with values every render sees, such as the page language's `texts`. */
  const api = (globals = {}) => {
    const withGlobals = (vars) => ({ ...globals, ...vars });
    return {
      part: (names, file, vars) => part(names, file, withGlobals(vars)),
      /** part(file, vars) for one component instance, with `component` and `variants` set. */
      parts: (names, variants = []) => (file, vars) => part(names, file, withGlobals({ component: names[0], variants, ...vars })),
      /** A template component's markup (names: the component, then those it extends), or null. */
      whole: (names, vars) => renderChain(chainOf(names, names[names.length - 1]), 0, withGlobals(vars)),
      component: (name) => specs[name] || null,
      warnings: () => [...warnings],
      withGlobals: (more) => api({ ...globals, ...more }),
    };
  };
  return api();
}

/** Template sources of a resolved theme, the base of the chain first so extending themes win. */
function themeTemplates(theme) {
  const rank = (file) => theme.chain.indexOf(file.split('/')[0]);
  const sources = [];
  const warnings = [];
  for (const file of [...theme.files.keys()].sort((a, b) => rank(a) - rank(b))) {
    const m = file.match(/^[^/]+\/components\/(.+)$/);
    const found = m && templateKey(m[1]);
    if (!found) continue;
    if (found.legacy) warnings.push({ code: 'legacy_component_file', file, expected: `${found.key}.liquid` });
    sources.push({ key: found.key, source: String(theme.files.get(file)), origin: { file } });
  }
  return { sources, warnings };
}

/**
 * The theme's own texts for `{{ 'key' | t }}`: `locales/<language>.json` along the theme
 * chain -> { texts(language) -> { key: text }, warnings }. The page language wins over its
 * base language (pt-BR over pt), which wins over English.
 */
function themeTexts(theme) {
  const rank = (file) => theme.chain.indexOf(file.split('/')[0]);
  const byTag = {};
  const warnings = [];
  for (const file of [...theme.files.keys()].sort((a, b) => rank(a) - rank(b))) {
    const m = file.match(/^[^/]+\/locales\/([^/]+)\.json$/);
    if (!m) continue;
    try {
      const tag = m[1].toLowerCase();
      byTag[tag] = { ...byTag[tag], ...JSON.parse(String(theme.files.get(file))) };
    } catch {
      warnings.push({ code: 'invalid_theme_texts', file });
    }
  }
  const texts = (language) => {
    const tag = String(language || 'en').toLowerCase();
    return { ...byTag.en, ...byTag[tag.split('-')[0]], ...byTag[tag] };
  };
  return { texts, warnings };
}

/** Build stamp of every template: a change to any of them rebuilds the whole site. */
function templatesStamp(themeSources, driveFiles) {
  const hash = crypto.createHash('sha1');
  for (const s of themeSources) hash.update(`${s.origin.file}\0${s.source}\0`);
  for (const f of driveFiles) hash.update(`${f.fileId}\0${f.md5 || f.modifiedTime}\0`);
  return hash.digest('hex');
}

module.exports = { templateKey, unsafeReason, createTemplates, safe, cellValue, namesOf, themeTemplates, themeTexts, templatesStamp };
