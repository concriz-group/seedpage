'use strict';

/**
 * A site in the shape of the in-memory Drive (FakeDrive) from a plain
 * description, so starters, tests and the setup write the same folders:
 *
 *   driveSite({ id, conf: { site, policies, resources, templates: { name: tabs }, models: { name: tabs } },
 *               content: { pages, pageSettings, fragments, fragmentSettings, items: { path: doc | tabs },
 *                          assets: { 'logo.png': Buffer }, data: { path: Buffer | tabs }, tags: tabs } })
 *     -> { rootId, files, docs, sheets, bytes }
 */

const { MIME } = require('./drive-client');

const IMAGE_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', gif: 'image/gif', ico: 'image/x-icon' };
const TREES = [
  ['pages', 'pages', MIME.DOC],
  ['pageSettings', 'page-settings', MIME.SHEET],
  ['fragments', 'fragments', MIME.DOC],
  ['fragmentSettings', 'fragment-settings', MIME.SHEET],
  ['items', 'items', MIME.DOC],
];

/** The Drive ID a described file gets: fileIdFor('SITE', 'pages', 'about/team'), to link to it from a Doc. */
const fileIdFor = (id, key, path = '') => `${id}_${key}${path ? `_${path}` : ''}`.replace(/[^A-Za-z0-9_-]/g, '_');

function driveSite({ id = 'SITE', conf = {}, content = {} } = {}) {
  const idOf = (key) => fileIdFor(id, key);
  const rootId = idOf('root');
  const files = { [rootId]: [] };
  const docs = {};
  const sheets = {};
  const bytes = {};
  const add = (parent, file) => {
    files[parent] = files[parent] || [];
    files[parent].push(file);
  };
  const folder = (parent, key, name) => {
    const folderId = idOf(key);
    if (!(files[parent] || []).some((f) => f.id === folderId)) add(parent, { id: folderId, name, mimeType: MIME.FOLDER });
    files[folderId] = files[folderId] || [];
    return folderId;
  };
  /** Places a file at a path ("en/about/team") under a folder, creating its folders. */
  const place = (base, key, path, file) => {
    const parts = path.split('/');
    let parent = base;
    parts.slice(0, -1).forEach((name, i) => {
      parent = folder(parent, `${key}_dir_${parts.slice(0, i + 1).join('_')}`, name);
    });
    const fileId = idOf(`${key}_${path}`);
    add(parent, { id: fileId, name: parts[parts.length - 1], ...file });
    return fileId;
  };

  const confId = folder(rootId, 'conf', 'conf');
  const contentId = folder(rootId, 'content', 'content');
  for (const name of ['site', 'policies', 'resources']) {
    if (conf[name]) sheets[place(confId, 'conf', name, { mimeType: MIME.SHEET })] = conf[name];
  }
  for (const [key, kind] of [['templates', 'template'], ['models', 'model']]) {
    if (!conf[key]) continue;
    const base = folder(confId, key, key);
    for (const [name, tabs] of Object.entries(conf[key])) sheets[place(base, kind, name, { mimeType: MIME.SHEET })] = tabs;
  }
  for (const [key, folderName, mimeType] of TREES) {
    if (!content[key]) continue;
    const base = folder(contentId, key, folderName);
    for (const [path, value] of Object.entries(content[key])) {
      const fileId = place(base, key, path, { mimeType });
      if (mimeType === MIME.DOC) docs[fileId] = { ...value, documentId: fileId };
      else sheets[fileId] = value;
    }
  }
  if (content.tags) sheets[place(contentId, 'content', 'tags', { mimeType: MIME.SHEET })] = content.tags;
  if (content.assets) {
    const base = folder(contentId, 'assets', 'assets');
    for (const [path, buf] of Object.entries(content.assets)) {
      const fileId = place(base, 'asset', path, { mimeType: IMAGE_TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream' });
      bytes[fileId] = buf;
    }
  }
  if (content.data) {
    const base = folder(contentId, 'data', 'data');
    for (const [path, value] of Object.entries(content.data)) {
      if (Buffer.isBuffer(value)) bytes[place(base, 'data', `${path}.json`, { mimeType: 'application/json' })] = value;
      else sheets[place(base, 'data', path, { mimeType: MIME.SHEET })] = value;
    }
  }
  return { rootId, files, docs, sheets, bytes };
}

module.exports = { driveSite, fileIdFor };
