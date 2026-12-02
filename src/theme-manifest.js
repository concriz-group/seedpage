'use strict';

const { ConfigError } = require('./config-error');

/**
 * Theme manifests: validation and `extends` resolution. Theme code comes only
 * from the repository; every problem here is a configuration error that stops
 * the build, reported with a code the CLI translates.
 */

const path = require('path');
const { BLOCK_TYPES } = require('./components');
const { templateSpec } = require('./template-components');
const { resolveComponents } = require('./component-specs');

class ThemeError extends ConfigError {
  constructor(code, params = {}) {
    super('cli.theme', code, params);
  }
}

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;
const LOADS = ['module', 'async'];
const POSITIONS = ['head', 'body-end'];
const KINDS = ['fonts', 'styles', 'scripts'];

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isStringList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x);

/** Checks a path written in a theme and returns it normalized, relative to the theme root. */
function safeRelative(ref, from, theme) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('/')) {
    throw new ThemeError('external_reference', { theme, ref });
  }
  const rel = path.posix.normalize(path.posix.join(path.posix.dirname(from), ref));
  if (rel.startsWith('..')) throw new ThemeError('file_outside_theme', { theme, ref });
  return rel;
}

function scopeOf(entry, theme, blockTypes) {
  const scopes = ['templates', 'blocks', 'optional'].filter((k) => entry[k] !== undefined);
  const invalid = (detail) => new ThemeError('invalid_manifest', { theme, detail });
  if (scopes.length > 1) throw invalid(`${entry.id}: more than one scope`);
  if (entry.templates !== undefined && !isStringList(entry.templates)) throw invalid(`${entry.id}: templates`);
  if (entry.blocks !== undefined) {
    if (!isStringList(entry.blocks)) throw invalid(`${entry.id}: blocks`);
    const unknown = entry.blocks.find((b) => !blockTypes.has(b));
    if (unknown) throw new ThemeError('unknown_block', { theme, id: entry.id, block: unknown });
  }
  if (entry.optional !== undefined && entry.optional !== true) throw invalid(`${entry.id}: optional`);
  return scopes[0] || 'global';
}

function normalizeEntry(kind, entry, theme, files, blockTypes) {
  const invalid = (detail) => new ThemeError('invalid_manifest', { theme, detail });
  if (!isObject(entry) || !ID_RE.test(entry.id || '') || typeof entry.src !== 'string') {
    throw invalid(`${kind}: entries need a lowercase id and a src`);
  }
  const src = safeRelative(entry.src, 'theme.json', theme);
  if (kind === 'fonts' && !src.endsWith('.woff2')) throw invalid(`${entry.id}: fonts must be .woff2`);
  if (!files.has(src)) throw new ThemeError('missing_file', { theme, src });

  if (kind === 'fonts') {
    return { id: entry.id, src, preload: entry.preload === true, theme };
  }
  const base = { id: entry.id, src };
  const scope = scopeOf(entry, theme, blockTypes);
  const scoped = scope === 'templates' ? { templates: entry.templates } : scope === 'blocks' ? { blocks: entry.blocks } : {};
  if (kind === 'styles') {
    return { ...base, media: entry.media || 'all', preload: entry.preload === true, scope, ...scoped, theme };
  }
  const load = entry.load || 'module';
  const position = entry.position || 'head';
  if (!LOADS.includes(load) || !POSITIONS.includes(position)) throw invalid(`${entry.id}: load or position`);
  return { ...base, load, position, scope, ...scoped, theme };
}

function validateManifest(name, { manifest, files }, blockTypes) {
  const invalid = (detail) => new ThemeError('invalid_manifest', { theme: name, detail });
  if (!isObject(manifest) || manifest.name !== name) throw invalid('name must match the folder');
  for (const key of ['tokens', 'variants']) {
    if (manifest[key] !== undefined && !isObject(manifest[key])) throw invalid(key);
  }
  for (const [component, values] of Object.entries(manifest.variants || {})) {
    if (!blockTypes.has(component)) throw new ThemeError('unknown_block', { theme: name, id: 'variants', block: component });
    if (!isStringList(values) || !values.every((v) => ID_RE.test(v))) throw invalid(`variants.${component}`);
  }
  // the color combinations offered for the theme, and the pairs of colors its text is read in
  if (manifest.palettes !== undefined) {
    if (!Array.isArray(manifest.palettes)) throw invalid('palettes');
    for (const p of manifest.palettes) {
      if (!isObject(p) || !ID_RE.test(p.name || '') || !isObject(p.label) || !isObject(p.tokens)) throw invalid(`palettes.${p?.name || '?'}`);
      if (!Object.entries(p.tokens).every(([k, v]) => /^color-[a-z-]+$/.test(k) && HEX_RE.test(v))) throw invalid(`palettes.${p.name}.tokens`);
    }
  }
  if (manifest.contrast !== undefined && !(Array.isArray(manifest.contrast) && manifest.contrast.every((c) => Array.isArray(c) && c.length === 3 && c.slice(0, 2).every((x) => typeof x === 'string') && typeof c[2] === 'number'))) throw invalid('contrast');
  const grid = manifest.grid;
  if (grid !== undefined && typeof grid !== 'string' && !(isObject(grid) && typeof grid.use === 'string' && (grid.breakpoints === undefined || isObject(grid.breakpoints)))) throw invalid('grid');
  const entries = {};
  for (const kind of KINDS) {
    const list = manifest[kind] === undefined ? [] : manifest[kind];
    if (!Array.isArray(list)) throw invalid(kind);
    entries[kind] = list.map((e) => normalizeEntry(kind, e, name, files, blockTypes));
    const ids = entries[kind].map((e) => e.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) throw new ThemeError('duplicate_id', { theme: name, id: dup });
  }
  // a component folder's stylesheet loads, like a block-scoped entry, on pages using it
  for (const src of [...files.keys()].sort()) {
    const m = src.match(/^components\/([^/]+)\/([^/]+)\.css$/);
    if (m && m[1] === m[2] && blockTypes.has(m[1])) {
      entries.styles.push({ id: `component-${m[1]}`, src, media: 'all', preload: false, scope: 'blocks', blocks: [m[1]], theme: name });
    }
  }
  return entries;
}

function mergeEntries(parentList, childList) {
  const out = [...parentList];
  for (const entry of childList) {
    const i = out.findIndex((e) => e.id === entry.id);
    if (i >= 0) out[i] = entry;
    else out.push(entry);
  }
  return out;
}

/**
 * One declared component: a name and the component it extends (core or
 * declared, resolved later along the chain), fixed variants and defaults; or a
 * template component with its fields. -> { spec } or { error: { code, detail } }
 */
function checkComponent(component, spec) {
  const fail = (detail, code = 'invalid_manifest') => ({ error: { code, detail } });
  if (!ID_RE.test(component) || BLOCK_TYPES.includes(component)) return fail(`${component}: name`);
  if (!isObject(spec)) return fail(component);
  if ((spec.fields !== undefined || spec.items !== undefined) && !spec.extends) {
    const { spec: ok, error } = templateSpec(spec);
    return error ? fail(`${component}: ${error.detail}`) : { spec: ok };
  }
  if (typeof spec.extends !== 'string' || !ID_RE.test(spec.extends)) return fail(`${component}: extends`);
  if (spec.variants !== undefined && !isStringList(spec.variants)) return fail(`${component}: variants`);
  if (spec.defaults !== undefined && !isObject(spec.defaults)) return fail(`${component}: defaults`);
  return { spec: { extends: spec.extends, variants: spec.variants || [], defaults: spec.defaults || {} } };
}

function validateComponents(name, manifest) {
  const declared = manifest.components === undefined ? {} : manifest.components;
  if (!isObject(declared)) throw new ThemeError('invalid_manifest', { theme: name, detail: 'components' });
  const out = {};
  for (const [component, spec] of Object.entries(declared)) {
    const { spec: ok, error } = checkComponent(component, spec);
    if (error) throw new ThemeError('invalid_manifest', { theme: name, detail: `components.${error.detail}` });
    out[component] = ok;
  }
  return out;
}

/** Components declared by `components/<name>/component.json` in a theme; they win over the manifest. */
function folderComponents(theme, files) {
  const out = {};
  for (const [file, bytes] of files || []) {
    const m = file.match(/^components\/([^/]+)\/component\.json$/);
    if (!m) continue;
    let declared;
    try {
      declared = JSON.parse(String(bytes));
    } catch (err) {
      throw new ThemeError('invalid_manifest', { theme, detail: `${file}: ${err.message}` });
    }
    const { spec, error } = checkComponent(m[1], declared);
    if (error) throw new ThemeError('invalid_manifest', { theme, detail: `${file}: ${error.detail}` });
    out[m[1]] = spec;
  }
  return out;
}

/** resolveTheme(name, load) -> resolved theme; load(name) -> { manifest, files: Map } */
function resolveTheme(name, load) {
  const chain = [];
  const themes = [];
  for (let current = name; current; ) {
    if (chain.includes(current)) throw new ThemeError('extends_cycle', { theme: name, chain: [...chain, current] });
    chain.push(current);
    const theme = load(current);
    themes.unshift({ name: current, theme, components: { ...validateComponents(current, theme.manifest), ...folderComponents(current, theme.files) } });
    current = theme.manifest.extends || null;
  }
  const components = Object.assign({}, ...themes.map((t) => t.components));
  const [problem] = resolveComponents(components).problems;
  if (problem?.unknownBase) throw new ThemeError('unknown_component', { theme: name, name: problem.name, base: problem.unknownBase });
  if (problem) throw new ThemeError('invalid_manifest', { theme: name, detail: `components.${problem.detail}` });
  // a container's variations come from the theme too (core-model.md §6), like a component's
  const blockTypes = new Set([...BLOCK_TYPES, 'container', ...Object.keys(components)]);
  const loaded = themes.map((t) => ({ ...t, entries: validateManifest(t.name, t.theme, blockTypes) }));

  const resolved = {
    name,
    chain: loaded.map((l) => l.name),
    version: loaded[loaded.length - 1].theme.manifest.version || null,
    tokens: {},
    palettes: [],
    contrast: [],
    variants: {},
    grid: 'bootstrap',
    navCollapse: null,
    components,
    fonts: [],
    styles: [],
    scripts: [],
    files: new Map(),
  };
  for (const { name: themeName, theme, entries } of loaded) {
    const m = theme.manifest;
    Object.assign(resolved.tokens, m.tokens);
    if (m.palettes) resolved.palettes = m.palettes;
    resolved.contrast.push(...(m.contrast || []));
    for (const [component, values] of Object.entries(m.variants || {})) resolved.variants[component] = [...new Set([...(resolved.variants[component] || []), ...values])];
    if (m.grid) resolved.grid = m.grid;
    if (m.navCollapse) resolved.navCollapse = m.navCollapse;
    for (const kind of KINDS) resolved[kind] = mergeEntries(resolved[kind], entries[kind]);
    for (const [rel, buf] of theme.files) resolved.files.set(`${themeName}/${rel}`, buf);
  }
  return resolved;
}

module.exports = { resolveTheme, checkComponent, ThemeError, safeRelative };
