'use strict';

/**
 * Walks a site folder in Drive (docs/design/core-model.md §3) and maps it:
 *
 *   conf/     site, policies, resources (Sheets), templates/, models/ (one Sheet each)
 *   content/  pages/, page-settings/, fragments/, fragment-settings/, assets/, data/, items/
 *
 * Every tree is kept by its path in Drive ("en/about/index"); pages also get
 * their address. Which top folders are languages is decided later, from the
 * site settings. This is the only place that maps folders to addresses.
 */

const { MIME } = require('./drive-client');
const { slugify } = require('./doc-content');
const { createLimiter } = require('./map-limit');

const CONCURRENCY = 6;
const MAX_DEPTH = 8;
const CONTENT_TREES = ['pages', 'page-settings', 'fragments', 'fragment-settings', 'assets', 'data', 'items'];

/** "Ração Premium" -> "racao-premium"; names starting with _ or ~ are left out. */
function fileSlug(name) {
  if (name.startsWith('_') || name.startsWith('~')) return null;
  return slugify(name.replace(/\.[a-z0-9]+$/i, '')) || null;
}

const entryOf = (f) => ({ fileId: f.id, name: f.name, mimeType: f.mimeType, modifiedTime: f.modifiedTime, md5: f.md5Checksum || null });

/** The folder and its subfolders, listed in parallel: { id, items, children: Map(id -> tree) } */
async function listTree(list, folderId, depth = 0) {
  if (depth > MAX_DEPTH) return { id: folderId, tooDeep: true, items: [], children: new Map() };
  const items = await list(folderId);
  const subfolders = items.filter((f) => f.mimeType === MIME.FOLDER && fileSlug(f.name));
  const trees = await Promise.all(subfolders.map((f) => listTree(list, f.id, depth + 1)));
  return { id: folderId, items, children: new Map(subfolders.map((f, i) => [f.id, trees[i]])) };
}

const folderIdsOf = (tree) => [tree.id, ...[...tree.children.values()].flatMap(folderIdsOf)];

/** Files of a tree by their path ("en/about/index"), with the file's extension kept for assets. */
function filesOf(tree, warn, { keepExtension = false, prefix = '' } = {}) {
  if (tree.tooDeep) {
    warn({ code: 'max_depth_exceeded', path: prefix });
    return [];
  }
  return tree.items.flatMap((f) => {
    const slug = fileSlug(f.name);
    if (!slug) return [];
    if (f.mimeType === MIME.FOLDER) return filesOf(tree.children.get(f.id), warn, { keepExtension, prefix: `${prefix}${slug}/` });
    const ext = keepExtension ? (f.name.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase() : '';
    return [{ ...entryOf(f), path: `${prefix}${slug}`, ...(keepExtension ? { ext } : {}) }];
  });
}

/** The folders of a tree, empty ones too: [{ path, name, id }] */
function foldersOf(tree, prefix = '') {
  if (tree.tooDeep) return [];
  return tree.items.flatMap((f) => {
    const slug = fileSlug(f.name);
    if (!slug || f.mimeType !== MIME.FOLDER) return [];
    return [{ path: `${prefix}${slug}`, name: f.name, id: f.id }, ...foldersOf(tree.children.get(f.id), `${prefix}${slug}/`)];
  });
}

/** "about/index" -> "/about/", "about/team" -> "/about/team/", "index" -> "/" */
const addressOf = (path) => {
  const parts = path.split('/');
  if (parts[parts.length - 1] === 'index') parts.pop();
  return parts.length ? `/${parts.join('/')}/` : '/';
};

function byName(items) {
  const out = {};
  for (const f of items) {
    const slug = fileSlug(f.name);
    // a file named exactly so wins over one that only slugs to the name (site.config -> site)
    if (slug && !(out[slug]?.name === slug && f.name !== slug)) out[slug] = f;
  }
  return out;
}

/**
 * discoverSite(drive, rootFolderId) -> {
 *   settings, policies, resources, tags: entry | null, templates: { name: entry }, models: { name: entry },
 *   pages: [{ fileId, path (Drive), address, slug, modifiedTime }],
 *   pageSettings, fragments, fragmentSettings, data: { path: entry },
 *   assets: { path: entry & { address } }, items: [entry & { path, slug }] (Docs under content/items: the
 *   first folder is the model, or the language then the model), byId, folders, folderIds, rightsFolderId, warnings
 * }
 */
async function discoverSite(drive, rootFolderId) {
  const warnings = [];
  const warn = (w) => warnings.push(w);
  const limit = createLimiter(drive.concurrency || CONCURRENCY);
  const listed = drive.listTree ? await drive.listTree(rootFolderId) : {};
  const list = (id) => (listed[id] ? Promise.resolve(listed[id]) : limit(() => drive.listFolder(id)));

  const top = byName(await list(rootFolderId));
  if (!top.conf) warn({ code: 'missing_folder', folder: 'conf' });
  if (!top.content) warn({ code: 'missing_folder', folder: 'content' });
  const [confItems, contentItems] = await Promise.all([top.conf ? list(top.conf.id) : [], top.content ? list(top.content.id) : []]);
  const conf = byName(confItems);
  const content = byName(contentItems);

  const sheet = (f) => (f && f.mimeType === MIME.SHEET ? entryOf(f) : null);
  const out = {
    settings: sheet(conf.site),
    policies: sheet(conf.policies),
    resources: sheet(conf.resources),
    // the site's tags: content, kept by editors like pages
    tags: sheet(content.tags),
    templates: {},
    models: {},
    pages: [],
    items: [],
    pageSettings: {},
    fragments: {},
    fragmentSettings: {},
    assets: {},
    data: {},
    byId: {},
  };
  if (!out.settings) warn({ code: 'missing_site_settings' });
  if (!content.pages) warn({ code: 'missing_folder', folder: 'pages' });

  const trees = await Promise.all(CONTENT_TREES.map((name) => (content[name]?.mimeType === MIME.FOLDER ? listTree(list, content[name].id) : null)));
  const tree = Object.fromEntries(CONTENT_TREES.map((name, i) => [name, trees[i]]));
  const [templatesTree, modelsTree] = await Promise.all(['templates', 'models'].map((name) => (conf[name]?.mimeType === MIME.FOLDER ? listTree(list, conf[name].id) : null)));

  for (const f of templatesTree ? filesOf(templatesTree, warn) : []) {
    if (f.mimeType !== MIME.SHEET) continue;
    out.templates[f.path] = f;
    out.byId[f.fileId] = { kind: 'template', name: f.path };
  }
  for (const f of modelsTree ? filesOf(modelsTree, warn) : []) {
    if (f.mimeType !== MIME.SHEET) continue;
    out.models[f.path] = f;
    out.byId[f.fileId] = { kind: 'model', name: f.path };
  }
  for (const f of tree.items ? filesOf(tree.items, warn) : []) {
    if (f.mimeType !== MIME.DOC) continue;
    out.items.push({ ...f, slug: f.path.split('/').pop() });
    out.byId[f.fileId] = { kind: 'item', name: f.path };
  }
  for (const f of tree.pages ? filesOf(tree.pages, warn) : []) {
    if (f.mimeType !== MIME.DOC) continue;
    const page = { fileId: f.fileId, path: f.path, address: addressOf(f.path), slug: f.path.split('/').pop(), modifiedTime: f.modifiedTime, md5: null };
    out.pages.push(page);
    out.byId[f.fileId] = { kind: 'page', path: page.address, name: f.path };
  }
  const keep = (name, kind, mime) => {
    for (const f of tree[name] ? filesOf(tree[name], warn) : []) {
      if (mime && f.mimeType !== mime) continue;
      out[kind][f.path] = f;
      out.byId[f.fileId] = { kind: kind.replace(/s$/, ''), name: f.path };
    }
  };
  keep('page-settings', 'pageSettings', MIME.SHEET);
  keep('fragments', 'fragments', MIME.DOC);
  keep('fragment-settings', 'fragmentSettings', MIME.SHEET);
  for (const f of tree.data ? filesOf(tree.data, warn) : []) {
    const kind = f.mimeType === MIME.SHEET ? 'sheet' : /\.json$/i.test(f.name) ? 'json' : null;
    if (!kind) continue;
    out.data[f.path] = { ...f, kind };
    out.byId[f.fileId] = { kind: 'data', name: f.path };
  }
  // the asset folders, empty ones too: the console organizes files in them
  out.assetFolders = tree.assets ? foldersOf(tree.assets) : [];
  // the fragment folders, empty ones too: the console organizes fragments in them
  out.fragmentFolders = tree.fragments ? foldersOf(tree.fragments) : [];
  for (const f of tree.assets ? filesOf(tree.assets, warn, { keepExtension: true }) : []) {
    const address = `/assets/${f.path}.${f.ext || 'bin'}`;
    out.assets[f.path] = { ...f, address, md5Checksum: f.md5 };
    out.byId[f.fileId] = { kind: 'asset', path: address, name: f.path };
  }

  const seen = new Map();
  for (const p of out.pages) {
    if (seen.has(p.address)) warn({ code: 'duplicate_url', path: p.address, files: [seen.get(p.address), p.fileId] });
    else seen.set(p.address, p.fileId);
  }
  for (const f of [out.settings, out.policies, out.resources].filter(Boolean)) out.byId[f.fileId] = { kind: 'config', name: f.name };

  out.rightsFolderId = top.content ? top.content.id : rootFolderId;
  out.folders = {
    root: rootFolderId,
    conf: top.conf?.id || null,
    content: top.content?.id || null,
    templates: conf.templates?.id || null,
    models: conf.models?.id || null,
    ...Object.fromEntries(CONTENT_TREES.map((name) => [name, content[name]?.id || null])),
  };
  out.folderIds = [rootFolderId, top.conf?.id, top.content?.id, ...(templatesTree ? folderIdsOf(templatesTree) : []), ...(modelsTree ? folderIdsOf(modelsTree) : []), ...trees.filter(Boolean).flatMap(folderIdsOf)].filter(Boolean);
  out.warnings = warnings;
  return out;
}

module.exports = { discoverSite, fileSlug, addressOf };
